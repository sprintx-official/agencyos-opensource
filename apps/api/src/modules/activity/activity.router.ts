import { Router, Response } from 'express'
import { authenticate, AuthRequest } from '../../shared/middleware/auth'
import { clientGate } from '../../shared/middleware/client-gate'
import { validate } from '../../shared/middleware/validate'
import { listActivityQuerySchema, type ListActivityQuery } from './activity.schema'
import { listActivity } from './activity.service'

export const activityRouter = Router()
activityRouter.use(authenticate)
activityRouter.use(clientGate({ allow: 'team-only' }))

activityRouter.get(
  '/',
  validate(listActivityQuerySchema, 'query'),
  async (req: AuthRequest, res: Response) => {
    res.json(await listActivity(req.user!, req.query as unknown as ListActivityQuery))
  },
)
