import { Router, Response } from 'express'
import { authenticate, AuthRequest } from '../../shared/middleware/auth'
import { clientGate } from '../../shared/middleware/client-gate'
import { requireRole } from '../../shared/middleware/roles'
import { validate } from '../../shared/middleware/validate'
import { withSignedAvatars } from '../../shared/middleware/sign-avatars'
import { trashParamsSchema, type TrashEntityType } from './trash.schema'
import * as trashService from './trash.service'

export const trashRouter = Router()
trashRouter.use(authenticate)
trashRouter.use(clientGate({ allow: 'team-only' }))
trashRouter.use(requireRole('OWNER'))

const entityParams = validate(trashParamsSchema, 'params')

function entityOf(req: AuthRequest) {
  return req.params as unknown as { entityType: TrashEntityType; id: string }
}

trashRouter.get('/', async (_req: AuthRequest, res: Response) => {
  res.json({ data: await withSignedAvatars(await trashService.listTrash()) })
})

trashRouter.get(
  '/:entityType/:id/children',
  entityParams,
  async (req: AuthRequest, res: Response) => {
    const { entityType, id } = entityOf(req)
    res.json({ data: await withSignedAvatars(await trashService.getChildren(entityType, id)) })
  },
)

trashRouter.post(
  '/:entityType/:id/restore',
  entityParams,
  async (req: AuthRequest, res: Response) => {
    const { entityType, id } = entityOf(req)
    await trashService.restoreEntity(entityType, id)
    res.status(204).end()
  },
)

trashRouter.delete('/:entityType/:id', entityParams, async (req: AuthRequest, res: Response) => {
  const { entityType, id } = entityOf(req)
  await trashService.permanentDeleteEntity(entityType, id)
  res.status(204).end()
})
