import { Router, Response } from 'express'
import { authenticate, AuthRequest } from '../../shared/middleware/auth'
import { clientGate } from '../../shared/middleware/client-gate'
import { validate } from '../../shared/middleware/validate'
import { logger } from '../../shared/lib/logger'
import {
  attachStickerAsAttachment,
  searchStickers,
  trendingStickers,
} from './sticker-search.service'
import {
  stickerAttachSchema,
  stickerSearchQuerySchema,
  stickerTrendingQuerySchema,
} from './sticker-search.schema'

export const stickerSearchRouter = Router()
stickerSearchRouter.use(authenticate)
stickerSearchRouter.use(clientGate({ allow: 'team-only' }))

stickerSearchRouter.get(
  '/trending',
  validate(stickerTrendingQuerySchema, 'query'),
  async (req: AuthRequest, res: Response) => {
    try {
      const { limit, offset } = req.query as unknown as { limit: number; offset: number }
      res.json({ data: await trendingStickers(limit, offset) })
    } catch (err) {
      logger.error(err, 'Failed to fetch trending stickers')
      res.status(502).json({ error: { code: 'BAD_GATEWAY', message: 'Sticker provider error' } })
    }
  },
)

stickerSearchRouter.get(
  '/search',
  validate(stickerSearchQuerySchema, 'query'),
  async (req: AuthRequest, res: Response) => {
    try {
      const { q, limit, offset } = req.query as unknown as {
        q: string
        limit: number
        offset: number
      }
      res.json({ data: await searchStickers(q, limit, offset) })
    } catch (err) {
      logger.error(err, 'Failed to search stickers')
      res.status(502).json({ error: { code: 'BAD_GATEWAY', message: 'Sticker provider error' } })
    }
  },
)

stickerSearchRouter.post(
  '/attach',
  validate(stickerAttachSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const data = await attachStickerAsAttachment(req.user!.userId, req.body)
      res.json({ data })
    } catch (err) {
      logger.error(err, 'Failed to attach sticker')
      res.status(500).json({ error: { code: 'INTERNAL', message: 'Failed to attach sticker' } })
    }
  },
)
