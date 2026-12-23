import { Router, Response } from 'express'
import { authenticate, AuthRequest } from '../../shared/middleware/auth'
import { clientGate } from '../../shared/middleware/client-gate'
import { withSignedAvatars } from '../../shared/middleware/sign-avatars'
import { logger } from '../../shared/lib/logger'
import * as dashboardService from './dashboard.service'

export const dashboardRouter = Router()
dashboardRouter.use(authenticate)
dashboardRouter.use(clientGate({ allow: 'team-only' }))

dashboardRouter.get('/stats', async (req: AuthRequest, res: Response) => {
  try {
    const stats = await dashboardService.getOverviewStats({
      userId: req.user!.userId,
      role: req.user!.role,
    })
    res.json({ data: await withSignedAvatars(stats) })
  } catch (err) {
    logger.error(err, 'Failed to fetch dashboard stats')
    res
      .status(500)
      .json({ error: { code: 'INTERNAL', message: 'Failed to fetch dashboard stats' } })
  }
})
