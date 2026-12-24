import { Router, Response } from 'express'
import {
  accessRoleSchema,
  assignAccessRoleSchema,
  deleteAccessRoleSchema,
} from '@agencyos/validation'
import { authenticate, type AuthRequest } from '../../shared/middleware/auth'
import { clientGate } from '../../shared/middleware/client-gate'
import { requireRole } from '../../shared/middleware/roles'
import { validate } from '../../shared/middleware/validate'
import * as service from './access-roles.service'

/** Owners only. No custom role can reach this, whatever modules it grants. */
export const accessRolesRouter = Router()

accessRolesRouter.use(authenticate, clientGate({ allow: 'team-only' }), requireRole('OWNER'))

accessRolesRouter.get('/', async (_req: AuthRequest, res: Response) => {
  res.json({ data: await service.listAccessRoles() })
})

accessRolesRouter.get('/history', async (_req: AuthRequest, res: Response) => {
  res.json({ data: await service.listAccessEvents() })
})

accessRolesRouter.post('/', validate(accessRoleSchema), async (req: AuthRequest, res: Response) => {
  res.status(201).json({ data: await service.createAccessRole(req.user!.userId, req.body) })
})

accessRolesRouter.put(
  '/assignments/:userId',
  validate(assignAccessRoleSchema),
  async (req: AuthRequest, res: Response) => {
    await service.assignAccessRole(
      req.user!.userId,
      req.params.userId as string,
      req.body.accessRoleId,
    )
    res.status(204).end()
  },
)

accessRolesRouter.put(
  '/:id',
  validate(accessRoleSchema),
  async (req: AuthRequest, res: Response) => {
    const data = await service.updateAccessRole(req.user!.userId, req.params.id as string, req.body)
    res.json({ data })
  },
)

accessRolesRouter.delete(
  '/:id',
  validate(deleteAccessRoleSchema),
  async (req: AuthRequest, res: Response) => {
    await service.deleteAccessRole(req.user!.userId, req.params.id as string, req.body ?? {})
    res.status(204).end()
  },
)
