import { Router, Response } from 'express'
import { authenticate, AuthRequest } from '../../shared/middleware/auth'
import { clientGate } from '../../shared/middleware/client-gate'
import { validate } from '../../shared/middleware/validate'
import { logger } from '../../shared/lib/logger'
import { attachGiphyAsAttachment, searchGifs, trendingGifs } from './gif-search.service'
import { gifAttachSchema, gifSearchQuerySchema, gifTrendingQuerySchema } from './gif-search.schema'

export const gifSearchRouter = Router()
gifSearchRouter.use(authenticate)
gifSearchRouter.use(clientGate({ allow: 'team-only' }))

gifSearchRouter.get(
  '/trending',
  validate(gifTrendingQuerySchema, 'query'),
  async (req: AuthRequest, res: Response) => {
    try {
      const { limit, offset } = req.query as unknown as { limit: number; offset: number }
      res.json({ data: await trendingGifs(limit, offset) })
    } catch (err) {
      logger.error(err, 'Failed to fetch trending GIFs')
      res.status(502).json({ error: { code: 'BAD_GATEWAY', message: 'GIF provider error' } })
    }
  },
)

gifSearchRouter.get(
  '/search',
  validate(gifSearchQuerySchema, 'query'),
  async (req: AuthRequest, res: Response) => {
    try {
      const { q, limit, offset } = req.query as unknown as {
        q: string
        limit: number
        offset: number
      }
      res.json({ data: await searchGifs(q, limit, offset) })
    } catch (err) {
      logger.error(err, 'Failed to search GIFs')
      res.status(502).json({ error: { code: 'BAD_GATEWAY', message: 'GIF provider error' } })
    }
  },
)

gifSearchRouter.post(
  '/attach',
  validate(gifAttachSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const data = await attachGiphyAsAttachment(req.user!.userId, req.body)
      res.json({ data })
    } catch (err) {
      logger.error(err, 'Failed to attach GIF')
      res.status(500).json({ error: { code: 'INTERNAL', message: 'Failed to attach GIF' } })
    }
  },
)
