import { Router, Response } from 'express'
import { BD_ROLES } from '@agencyos/types'
import { AuthRequest } from '../../shared/middleware/auth'
import { requireRole } from '../../shared/middleware/roles'
import { validate } from '../../shared/middleware/validate'
import { inviteUserSchema, updateClientProjectsSchema } from '@agencyos/validation'
import { clientGate } from '../../shared/middleware/client-gate'
import * as adminService from './users.admin.service'

export const userAdminRouter = Router()

userAdminRouter.post(
  '/invite',
  requireRole('OWNER', 'HR'),
  clientGate({ allow: 'team-only' }),
  validate(inviteUserSchema),
  async (req: AuthRequest, res: Response) => {
    const message = await adminService.inviteUser(req.user!, req.body)
    res.status(201).json({ message })
  },
)

userAdminRouter.put(
  '/:id/client-projects',
  requireRole('OWNER', ...BD_ROLES, 'HR'),
  clientGate({ allow: 'team-only' }),
  validate(updateClientProjectsSchema),
  async (req: AuthRequest, res: Response) => {
    const { staleSocket } = await adminService.setClientProjects(
      req.user!,
      req.params.id as string,
      req.body.projectIds,
    )
    res.json({ message: 'Client projects updated', staleSocket })
  },
)

userAdminRouter.get(
  '/:id/client-projects',
  requireRole('OWNER', ...BD_ROLES, 'HR'),
  clientGate({ allow: 'team-only' }),
  async (req: AuthRequest, res: Response) => {
    res.json({
      data: { projectIds: await adminService.getClientProjectIds(req.params.id as string) },
    })
  },
)
