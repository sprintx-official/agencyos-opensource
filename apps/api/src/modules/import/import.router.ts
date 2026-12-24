import { Router, Response } from 'express'
import { BD_ROLES } from '@agencyos/types'
import { authenticate, AuthRequest } from '../../shared/middleware/auth'
import { clientGate } from '../../shared/middleware/client-gate'
import { requireRole } from '../../shared/middleware/roles'
import { validate } from '../../shared/middleware/validate'
import { parseImportSchema, commitImportSchema, importJobParamSchema } from '@agencyos/validation'
import type { z } from 'zod'
import { badRequest, HttpError, notFound } from '../../shared/lib/http-error'
import { emptyToNull } from '../../shared/lib/utils'
import { ConversationType } from '@prisma/client'
import * as importService from './import.service'
import * as convService from './import.conversations-service'
import * as parserService from './import.parser-service'
import { commitImport } from './import.transaction-service'
import { importMessagesRouter } from './import.messages-router'
import { importBulkReviewRouter } from './import.bulk-review-router'
import { importAgentReviewRouter } from './import.agent-review-router'
import {
  batchesQuerySchema,
  conversationsQuerySchema,
  detectQuerySchema,
  errorFromTable,
  matchNamesBodySchema,
  salesChannelBodySchema,
} from './import.router-schemas'
import {
  enqueueImportParse,
  getImportJobStatus,
  ImportParseUnavailableError,
} from './import.parse.service'

export const importRouter = Router()

importRouter.use(authenticate)
importRouter.use(clientGate({ allow: 'team-only' }))
importRouter.use(importMessagesRouter)
importRouter.use(importAgentReviewRouter)
importRouter.use(importBulkReviewRouter)

importRouter.post(
  '/match-names',
  requireRole('OWNER', ...BD_ROLES),
  validate(matchNamesBodySchema),
  async (req: AuthRequest, res: Response) => {
    res.json({ data: await importService.matchNames(req.body.names) })
  },
)

importRouter.get(
  '/detect',
  requireRole('OWNER', ...BD_ROLES),
  validate(detectQuerySchema, 'query'),
  async (req: AuthRequest, res: Response) => {
    const { handle, platform } = req.query as unknown as z.infer<typeof detectQuerySchema>
    if (!handle || !platform) {
      res.json({
        data: {
          isNew: true,
          handle,
          accountContact: null,
          account: null,
          conversation: null,
          participantMappings: null,
          proTier: null,
        },
      })
      return
    }
    res.json({ data: await importService.detectFromHandle(handle, platform) })
  },
)

importRouter.post(
  '/parse',
  requireRole('OWNER', ...BD_ROLES),
  validate(parseImportSchema),
  async (req: AuthRequest, res: Response) => {
    const { platform, rawContent, conversationId, accountId } = req.body
    try {
      const job = await enqueueImportParse({
        kind: 'parse',
        platform,
        rawContent,
        conversationId,
        accountId,
      })
      res.status(202).json({ data: job })
    } catch (err) {
      if (!(err instanceof ImportParseUnavailableError)) throw err
      if (platform.toUpperCase() === 'WHATSAPP') {
        res.json({
          data: await parserService.parseImport({ ...req.body, detectCommercial: false }),
        })
        return
      }
      throw new HttpError(503, 'SERVICE_UNAVAILABLE', err.message)
    }
  },
)

importRouter.get(
  '/jobs/:jobId',
  requireRole('OWNER', ...BD_ROLES),
  validate(importJobParamSchema, 'params'),
  async (req: AuthRequest, res: Response) => {
    const job = await getImportJobStatus(req.params.jobId as string)
    if (!job) throw notFound('Parse job not found')
    res.json({ data: job })
  },
)

importRouter.post(
  '/',
  requireRole('OWNER', ...BD_ROLES),
  validate(commitImportSchema),
  async (req: AuthRequest, res: Response) => {
    const body = emptyToNull(req.body, ['projectId', 'deliverableId', 'accountId'])
    if (!(body.accountId as string | null) && !body.newAccount) {
      throw badRequest('INVALID_INPUT', 'Either accountId or newAccount is required')
    }
    try {
      const result = await commitImport(body, req.user!.userId)
      res.status(201).json({ data: result })
    } catch (e) {
      if (e instanceof Error && e.message.startsWith('NOT_FOUND:')) {
        throw notFound(e.message.substring(10))
      }
      throw e
    }
  },
)

importRouter.get(
  '/batches',
  requireRole('OWNER', ...BD_ROLES),
  validate(batchesQuerySchema, 'query'),
  async (req: AuthRequest, res: Response) => {
    const { role, userId } = req.user!
    const { page, limit, accountId, projectId } = req.query as unknown as z.infer<
      typeof batchesQuerySchema
    >
    const { batches, total } = await importService.listBatches({
      role,
      userId,
      page,
      limit,
      accountId,
      projectId,
    })
    res.json({
      data: batches,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    })
  },
)

importRouter.get(
  '/batches/:id',
  requireRole('OWNER', ...BD_ROLES),
  async (req: AuthRequest, res: Response) => {
    const { role, userId } = req.user!
    const batch = await importService.getBatchById(req.params.id as string, role, userId)
    if (!batch) throw notFound('Import batch not found')
    const { _count, ...batchData } = batch
    res.json({ data: { ...batchData, totalMessages: _count.messages } })
  },
)

importRouter.get(
  '/conversations',
  validate(conversationsQuerySchema, 'query'),
  async (req: AuthRequest, res: Response) => {
    const q = req.query as unknown as z.infer<typeof conversationsQuerySchema>
    const { data, total } = await convService.listConversations({
      role: req.user!.role,
      userId: req.user!.userId,
      page: q.page,
      limit: q.limit,
      scope: convService.readsImportedOnly(req.user!.userId) ? 'imported' : q.scope,
      filter: q.filter,
      accountId: q.accountId,
      includeProjectChats:
        q.includeProjectChats === '1' && !convService.readsImportedOnly(req.user!.userId),
      projectId: q.projectId,
      platform: q.platform,
      search: q.search,
    })
    res.json({
      data,
      pagination: { page: q.page, limit: q.limit, total, totalPages: Math.ceil(total / q.limit) },
    })
  },
)

importRouter.get('/conversations/:id/import-source', async (req: AuthRequest, res: Response) => {
  const { role, userId } = req.user!
  const conversationId = req.params.id as string
  const conversation = await convService.getConversationWithAuth(conversationId, role, userId)
  if (!conversation) throw notFound('Conversation not found')
  const source = await convService.getImportSource(conversationId)
  if (!source) throw notFound('No import batch found for this conversation')
  res.json({ data: source })
})

importRouter.delete(
  '/conversations/:id',
  requireRole('OWNER', ...BD_ROLES),
  async (req: AuthRequest, res: Response) => {
    const conversationId = req.params.id as string
    const conversation = await convService.findConversationForDelete(
      conversationId,
      req.user!.role,
      req.user!.userId,
    )
    if (!conversation || conversation.deletedAt) throw notFound('Conversation not found')
    if (conversation.type !== ConversationType.IMPORTED) {
      throw badRequest('INVALID_INPUT', 'Only imported conversations can be deleted')
    }
    await convService.softDeleteConversation(conversationId)
    res.json({ data: { message: 'Conversation deleted' } })
  },
)

importRouter.patch(
  '/conversations/:id/sales-channel',
  requireRole('OWNER', ...BD_ROLES),
  validate(salesChannelBodySchema),
  async (req: AuthRequest, res: Response) => {
    const conversationId = req.params.id as string
    const { salesChannelId } = req.body as { salesChannelId: string | null }
    const conversation = await convService.findImportedConversation(conversationId)
    if (!conversation) throw notFound('Imported conversation not found')
    if (salesChannelId) {
      const channel = await convService.findSalesChannel(salesChannelId)
      if (!channel) throw notFound('Sales channel not found')
    }
    const updated = await convService.updateSalesChannel(conversationId, salesChannelId)
    res.json({ data: { salesChannel: updated.salesChannel } })
  },
)

const CONVERSATION_PATCH_ERRORS: Record<string, [number, string, string]> = {
  NOT_FOUND: [404, 'NOT_FOUND', 'Imported conversation not found'],
  INVALID_PLATFORM: [400, 'INVALID_INPUT', 'Invalid platform'],
  PROJECT_NOT_FOUND: [400, 'INVALID_INPUT', 'Project not found'],
  NO_FIELDS: [400, 'INVALID_INPUT', 'No fields to update'],
}

importRouter.patch(
  '/conversations/:id',
  requireRole('OWNER', ...BD_ROLES),
  async (req: AuthRequest, res: Response) => {
    const result = await convService.patchConversation(req.params.id as string, req.body)
    if ('error' in result) throw errorFromTable(CONVERSATION_PATCH_ERRORS, result.error)
    res.json({ data: result.data })
  },
)

importRouter.post(
  '/conversations/:id/reparse',
  requireRole('OWNER', ...BD_ROLES),
  async (req: AuthRequest, res: Response) => {
    const conversationId = req.params.id as string
    const platform = await parserService.getReparsePlatform(conversationId)
    if (!platform) throw notFound('No import batch found')
    if (platform.toUpperCase() === 'WHATSAPP') {
      const result = await parserService.reparseConversation(conversationId)
      if (!result) throw notFound('Conversation not found')
      if ('error' in result) throw notFound('No import batch found')
      res.json({ data: result })
      return
    }
    try {
      const job = await enqueueImportParse({ kind: 'reparse', conversationId })
      res.status(202).json({ data: job })
    } catch (e) {
      if (e instanceof ImportParseUnavailableError) {
        throw new HttpError(503, 'SERVICE_UNAVAILABLE', e.message)
      }
      throw e
    }
  },
)
