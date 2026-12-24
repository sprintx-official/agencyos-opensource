import { Router, Response } from 'express'
import { BD_ROLES } from '@agencyos/types'
import { authenticate, AuthRequest } from '../../shared/middleware/auth'
import { requireRole } from '../../shared/middleware/roles'
import { validate } from '../../shared/middleware/validate'
import {
  updateUserSchema,
  updateUserStatusSchema,
  updateUserRoleSchema,
  updateUserDesignationSchema,
  setPasswordSchema,
  toggleHideFinanceSchema,
  listUsersQuerySchema,
} from '@agencyos/validation'
import * as usersService from './users.service'
import { userShiftRouter } from './users.shift.router'
import { userAdminRouter } from './users.admin.router'
import { userAvatarRouter } from './users.avatar.router'
import { clientGate } from '../../shared/middleware/client-gate'

export const userRouter = Router()

userRouter.use(authenticate)

userRouter.use(userShiftRouter)
userRouter.use(userAdminRouter)
userRouter.use(userAvatarRouter)

userRouter.get(
  '/',
  clientGate({ allow: 'team-only' }),
  validate(listUsersQuerySchema, 'query'),
  async (req: AuthRequest, res: Response) => {
    const filter = req.query as { role?: string | string[]; status?: string }
    res.json({ data: await usersService.listUsers(req.user!, filter) })
  },
)

userRouter.get('/designations', clientGate({ allow: 'team-only' }), async (_req, res: Response) => {
  res.json({ data: await usersService.listDesignations() })
})

userRouter.patch(
  '/me/hide-finance',
  requireRole('OWNER', ...BD_ROLES),
  clientGate({ allow: 'both' }),
  validate(toggleHideFinanceSchema),
  async (req: AuthRequest, res: Response) => {
    const { password, hideFinance } = req.body as { password: string; hideFinance: boolean }
    const data = await usersService.toggleHideFinance(req.user!.userId, password, hideFinance)
    res.json({ data })
  },
)

userRouter.get('/:id', clientGate({ allow: 'both' }), async (req: AuthRequest, res: Response) => {
  res.json({ data: await usersService.getUser(req.user!, req.params.id as string) })
})

userRouter.put(
  '/:id',
  clientGate({ allow: 'both' }),
  validate(updateUserSchema),
  async (req: AuthRequest, res: Response) => {
    const actor = { ...req.user!, refreshToken: req.cookies?.refreshToken }
    res.json({ data: await usersService.updateUser(actor, req.params.id as string, req.body) })
  },
)

userRouter.patch(
  '/:id/status',
  requireRole('OWNER', 'HR'),
  clientGate({ allow: 'team-only' }),
  validate(updateUserStatusSchema),
  async (req: AuthRequest, res: Response) => {
    const user = await usersService.updateUserStatus(
      req.user!,
      req.params.id as string,
      req.body.status,
    )
    res.json({ data: user })
  },
)

userRouter.patch(
  '/:id/role',
  requireRole('OWNER'),
  clientGate({ allow: 'team-only' }),
  validate(updateUserRoleSchema),
  async (req: AuthRequest, res: Response) => {
    const user = await usersService.updateUserRole(
      req.user!,
      req.params.id as string,
      req.body.role,
    )
    res.json({ data: user })
  },
)

userRouter.patch(
  '/:id/designation',
  requireRole('OWNER', 'HR'),
  clientGate({ allow: 'team-only' }),
  validate(updateUserDesignationSchema),
  async (req: AuthRequest, res: Response) => {
    const user = await usersService.updateUserDesignation(
      req.params.id as string,
      req.body.designation,
    )
    res.json({ data: user })
  },
)

userRouter.patch(
  '/:id/password',
  requireRole('OWNER', 'HR'),
  clientGate({ allow: 'team-only' }),
  validate(setPasswordSchema),
  async (req: AuthRequest, res: Response) => {
    await usersService.setUserPassword(req.user!, req.params.id as string, req.body.password)
    res.status(204).end()
  },
)
