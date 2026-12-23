import type { RequestHandler, Response, Router } from 'express'
import { z } from 'zod'
import type { AuthRequest } from '../middleware/auth'
import { validate } from '../middleware/validate'
import type { ConversationAccessMode } from './conversation-access'
import { idMessageParamSchema, idParamSchema } from './uuid-params'
import { logger } from './logger'
import { chatUpload, uploadChatAttachment } from './chat-upload'
import {
  listConversationMessages,
  listPinnedMessages,
  listThreadReplies,
  searchConversationMessages,
  type MessagePageParams,
} from './conversation-messages'

const messagesQuerySchema = z.object({
  cursor: z.string().optional(),
  cursorId: z.string().uuid().optional(),
  after: z.string().optional(),
  afterId: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(50),
})

const searchQuerySchema = z.object({ q: z.string().trim().default('') })

interface Options {
  noun: string
  withReferences: boolean
  requireAccess: (mode: ConversationAccessMode) => RequestHandler
  prefix?: string
  uploadExtras?: (req: AuthRequest) => Promise<{ projectId: string; accountId: string | null }>
}

function viewerOf(req: AuthRequest) {
  return { userId: req.user!.userId, role: req.user!.role }
}

function fail(res: Response, err: unknown, log: string, message: string) {
  logger.error(err, log)
  res.status(500).json({ error: { code: 'INTERNAL', message } })
}

export function registerConversationMessageRoutes(router: Router, opts: Options) {
  const { noun, requireAccess, prefix = '', uploadExtras } = opts
  const refs = { withReferences: opts.withReferences }
  const skip: RequestHandler = (_req, _res, next) => next()
  const params = prefix ? validate(idParamSchema, 'params') : skip
  const threadParams = validate(
    prefix ? idMessageParamSchema : z.object({ messageId: z.string().uuid() }).passthrough(),
    'params',
  )
  const read = requireAccess('read')

  router.get(
    `${prefix}/messages`,
    params,
    read,
    validate(messagesQuerySchema, 'query'),
    async (req, res) => {
      const conversationId = res.locals.conversationId as string | null
      try {
        if (!conversationId) return void res.json({ data: [], hasMore: false })
        const page = req.query as unknown as MessagePageParams
        res.json(
          await listConversationMessages(conversationId, viewerOf(req as AuthRequest), page, refs),
        )
      } catch (err) {
        fail(res, err, `Failed to list ${noun} messages`, 'Failed to load messages')
      }
    },
  )

  router.get(`${prefix}/messages/pinned`, params, read, async (req, res) => {
    const conversationId = res.locals.conversationId as string | null
    try {
      if (!conversationId) return void res.json({ data: [] })
      const data = await listPinnedMessages(conversationId, viewerOf(req as AuthRequest), refs)
      res.json({ data })
    } catch (err) {
      fail(res, err, `Failed to fetch pinned ${noun} messages`, 'Failed to fetch pinned messages')
    }
  })

  router.get(`${prefix}/messages/:messageId/thread`, threadParams, read, async (req, res) => {
    const conversationId = res.locals.conversationId as string | null
    try {
      if (!conversationId) return void res.json({ data: [], firstUnreadReplyId: null })
      const result = await listThreadReplies(
        conversationId,
        req.params.messageId as string,
        viewerOf(req as AuthRequest),
        refs,
      )
      if (!result) {
        res
          .status(404)
          .json({ error: { code: 'NOT_FOUND', message: `Parent message not in this ${noun}` } })
        return
      }
      res.json(result)
    } catch (err) {
      fail(res, err, `Failed to fetch ${noun} thread`, 'Failed to fetch thread')
    }
  })

  router.get(
    `${prefix}/search`,
    params,
    read,
    validate(searchQuerySchema, 'query'),
    async (req, res) => {
      const conversationId = res.locals.conversationId as string | null
      const { q } = req.query as unknown as { q: string }
      try {
        if (!conversationId || q.length < 2) return void res.json({ data: [] })
        res.json({ data: await searchConversationMessages(conversationId, q) })
      } catch (err) {
        fail(res, err, `Failed to search ${noun} messages`, 'Failed to search')
      }
    },
  )

  router.post(
    `${prefix}/upload`,
    params,
    requireAccess('write'),
    chatUpload.single('file'),
    async (req, res) => {
      const file = req.file
      if (!file) {
        res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'No file provided' } })
        return
      }
      try {
        const extras = uploadExtras ? await uploadExtras(req as AuthRequest) : {}
        const data = await uploadChatAttachment({
          userId: (req as AuthRequest).user!.userId,
          buffer: file.buffer,
          originalName: file.originalname,
          mimetype: file.mimetype,
          size: file.size,
          ...extras,
        })
        res.json({ data })
      } catch (err) {
        fail(res, err, `Failed to upload ${noun} file`, 'Failed to upload file')
      }
    },
  )
}
