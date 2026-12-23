import { Router, type Response } from 'express'
import type { PatScope } from '@agencyos/types'
import { authenticate, type AuthRequest } from '../../shared/middleware/auth'
import { clientGate } from '../../shared/middleware/client-gate'
import { validate } from '../../shared/middleware/validate'
import { createPatSchema, patActivityQuerySchema } from './pat.schema'
import { createPat, listPatsForUser, revokePat, listActivityForPat } from './pat.service'
import { logger } from '../../shared/lib/logger'

export const patRouter = Router()

patRouter.use(authenticate)
patRouter.use(clientGate({ allow: 'team-only' }))

patRouter.get('/', async (req: AuthRequest, res: Response) => {
  res.json({ data: await listPatsForUser(req.user!.userId) })
})

patRouter.post('/', validate(createPatSchema), async (req: AuthRequest, res: Response) => {
  const { name, scopes, expiresAt } = req.body as {
    name: string
    scopes: PatScope[]
    expiresAt: string | null
  }
  const { token, fullToken } = await createPat({
    userId: req.user!.userId,
    role: req.user!.role,
    name,
    scopes,
    expiresAt: expiresAt ? new Date(expiresAt) : null,
  })
  logger.info({ userId: req.user!.userId, patId: token.id, scopes }, 'pat created')
  res.status(201).json({ data: { token, fullToken } })
})

patRouter.delete('/:id', async (req: AuthRequest, res: Response) => {
  await revokePat(req.user!.userId, req.params.id as string)
  res.status(204).end()
})

patRouter.get(
  '/:id/activity',
  validate(patActivityQuerySchema, 'query'),
  async (req: AuthRequest, res: Response) => {
    const { limit } = req.query as unknown as { limit: number }
    res.json({ data: await listActivityForPat(req.user!.userId, req.params.id as string, limit) })
  },
)
