import { Router, Response } from 'express'
import { authenticate, AuthRequest } from '../../shared/middleware/auth'
import { clientGate } from '../../shared/middleware/client-gate'
import { getIO } from '../../shared/socket'
import { getOnlineUserIds } from './presence'

export const presenceRouter = Router()
presenceRouter.use(authenticate)
presenceRouter.use(clientGate({ allow: 'team-only' }))

presenceRouter.get('/', (_req: AuthRequest, res: Response) => {
  res.json({ data: Array.from(getOnlineUserIds(getIO())) })
})
