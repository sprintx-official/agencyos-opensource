import { Router, type Response } from 'express'
import { authenticate, type AuthRequest } from '../../shared/middleware/auth'
import { logger } from '../../shared/lib/logger'
import { searchAccessibleMessages } from './search-global-messages.service'

export const searchRouter = Router()
searchRouter.use(authenticate)

searchRouter.get('/messages', async (req: AuthRequest, res: Response) => {
  const query = String(req.query.q ?? '').trim()
  if (query.length < 2) {
    res.json({ data: [] })
    return
  }
  try {
    const data = await searchAccessibleMessages(req.user!, query)
    res.json({ data })
  } catch (err) {
    logger.error({ err }, 'Global message search failed')
    res.status(500).json({ error: { code: 'INTERNAL', message: 'Search failed' } })
  }
})
