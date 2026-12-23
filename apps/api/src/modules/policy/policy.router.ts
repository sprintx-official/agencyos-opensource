import { Router, type Response } from 'express'
import { z } from 'zod'
import { policyUpdateSchema } from '@agencyos/validation'
import { authenticate, type AuthRequest } from '../../shared/middleware/auth'
import { clientGate } from '../../shared/middleware/client-gate'
import { validate } from '../../shared/middleware/validate'
import { requirePolicyAdmin } from '../../shared/access/policy-access'
import * as service from './policy.service'

const idParamsSchema = z.object({ id: z.string().uuid() })

export const policyRouter = Router()
policyRouter.use(authenticate)
policyRouter.use(clientGate({ allow: 'team-only' }))

policyRouter.get('/', (_req: AuthRequest, res: Response) => {
  res.json({ data: service.getPolicy() })
})

policyRouter.get('/history', requirePolicyAdmin, async (_req: AuthRequest, res: Response) => {
  res.json({ data: await service.listPolicyHistory() })
})

policyRouter.patch(
  '/',
  requirePolicyAdmin,
  validate(policyUpdateSchema),
  async (req: AuthRequest, res: Response) => {
    res.json({ data: await service.updatePolicy(req.user!.userId, req.body) })
  },
)

policyRouter.delete(
  '/history/:id',
  requirePolicyAdmin,
  validate(idParamsSchema, 'params'),
  async (req: AuthRequest, res: Response) => {
    await service.cancelScheduledChange(req.user!.userId, req.params.id as string)
    res.status(204).end()
  },
)
