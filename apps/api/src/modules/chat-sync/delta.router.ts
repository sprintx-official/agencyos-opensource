import { Router, Response } from 'express'
import { z } from 'zod'
import { authenticate, AuthRequest } from '../../shared/middleware/auth'
import { validate } from '../../shared/middleware/validate'
import { requireConversationAccess } from '../../shared/lib/require-conversation-access'
import { prismaHard } from '../../shared/lib/prisma'
import { logger } from '../../shared/lib/logger'
import { signMessageWithSeq } from '../../shared/socket/conversation-message-create'
import { getDelta, referencingMessages } from './delta.service'
import { listCursorsFor } from '../chat-cursors/chat-cursors.service'
import { getBootstrap } from './bootstrap.service'
import { getMessageContext, listUnreadThreads } from '../../shared/lib/thread-reads'
import { attachReferences } from '../project-chat/project-chat.references'

type SignedRow = Record<string, unknown> & { id: string; metadata: unknown }

async function withReferences(req: AuthRequest, rows: Parameters<typeof signMessageWithSeq>[0][]) {
  const signed = (await Promise.all(rows.map(signMessageWithSeq))) as SignedRow[]
  return attachReferences(req.user!.userId, req.user!.role, signed)
}

const limitQuery = (fallback: number, max: number) =>
  z.coerce
    .number()
    .optional()
    .transform((n) =>
      n !== undefined && Number.isFinite(n) && n > 0 ? Math.min(Math.floor(n), max) : fallback,
    )

const bootstrapQuerySchema = z.object({ limit: limitQuery(80, 100) })

const deltaQuerySchema = z.object({
  afterSeq: z
    .string()
    .regex(/^-?\d+$/, 'Invalid afterSeq')
    .default('0')
    .transform((v) => {
      const seq = BigInt(v)
      return seq < 0n ? 0n : seq
    }),
  limit: limitQuery(200, 500),
})

const referencesQuerySchema = z.object({
  ids: z
    .string()
    .transform((v) => v.split(',').filter(Boolean))
    .pipe(z.array(z.string().max(64)).min(1).max(100)),
})

export const chatDeltaRouter = Router()
chatDeltaRouter.use(authenticate)

const requireConversationRead = requireConversationAccess('read', { notFound404: true })

chatDeltaRouter.get(
  '/:id/messages/bootstrap',
  requireConversationRead,
  validate(bootstrapQuerySchema, 'query'),
  async (req: AuthRequest, res: Response) => {
    try {
      const { limit } = req.query as unknown as { limit: number }
      const id = req.params.id as string
      const page = await getBootstrap(prismaHard, id, limit)
      const rows = await withReferences(req, page.rows)
      res.json({ rows, cursor: page.cursor, cursors: await listCursorsFor(id) })
    } catch (err) {
      logger.error(err, 'Failed to bootstrap conversation messages')
      res.status(500).json({ error: { code: 'INTERNAL', message: 'Failed to bootstrap messages' } })
    }
  },
)

chatDeltaRouter.get(
  '/:id/messages/delta',
  requireConversationRead,
  validate(deltaQuerySchema, 'query'),
  async (req: AuthRequest, res: Response) => {
    try {
      const { afterSeq, limit } = req.query as unknown as { afterSeq: bigint; limit: number }
      const page = await getDelta(prismaHard, req.params.id as string, afterSeq, limit)
      const rows = await withReferences(req, page.rows)
      res.json({ rows, hasMore: page.hasMore })
    } catch (err) {
      logger.error(err, 'Failed to fetch conversation delta')
      res.status(500).json({ error: { code: 'INTERNAL', message: 'Failed to fetch delta' } })
    }
  },
)

chatDeltaRouter.get(
  '/:id/messages/references',
  requireConversationRead,
  validate(referencesQuerySchema, 'query'),
  async (req: AuthRequest, res: Response) => {
    try {
      const { ids } = req.query as unknown as { ids: string[] }
      const rows = await referencingMessages(prismaHard, req.params.id as string, ids)
      const hydrated = await attachReferences(req.user!.userId, req.user!.role, rows)
      res.json({ data: Object.fromEntries(hydrated.map((m) => [m.id, m.references])) })
    } catch (err) {
      logger.error(err, 'Failed to refresh message references')
      res.status(500).json({ error: { code: 'INTERNAL', message: 'Failed to refresh references' } })
    }
  },
)

chatDeltaRouter.get(
  '/:id/threads/unread',
  requireConversationRead,
  async (req: AuthRequest, res: Response) => {
    try {
      res.json(await listUnreadThreads(req.user!.userId, req.params.id as string))
    } catch (err) {
      logger.error(err, 'Failed to fetch unread threads')
      res
        .status(500)
        .json({ error: { code: 'INTERNAL', message: 'Failed to fetch unread threads' } })
    }
  },
)

chatDeltaRouter.get(
  '/:id/messages/:messageId/context',
  requireConversationRead,
  async (req: AuthRequest, res: Response) => {
    try {
      const context = await getMessageContext(
        req.params.id as string,
        req.params.messageId as string,
      )
      if (!context) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Message not found' } })
        return
      }
      res.json(context)
    } catch (err) {
      logger.error(err, 'Failed to fetch message context')
      res.status(500).json({ error: { code: 'INTERNAL', message: 'Failed to fetch context' } })
    }
  },
)
