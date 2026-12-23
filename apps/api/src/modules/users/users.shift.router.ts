import { Router, Response } from 'express'
import { AuthRequest } from '../../shared/middleware/auth'
import { requireRole } from '../../shared/middleware/roles'
import { validate } from '../../shared/middleware/validate'
import { assignShiftSchema, bulkAssignShiftSchema } from '@agencyos/validation'
import * as usersService from './users.service'

export const userShiftRouter = Router()

userShiftRouter.post(
  '/shift/bulk-assign',
  requireRole('HR', 'OWNER'),
  validate(bulkAssignShiftSchema),
  async (req: AuthRequest, res: Response) => {
    const count = await usersService.bulkAssignUserShift(req.body.userIds, req.body.shiftId)
    res.json({ data: { count } })
  },
)

userShiftRouter.patch(
  '/:id/shift',
  requireRole('HR', 'OWNER'),
  validate(assignShiftSchema),
  async (req: AuthRequest, res: Response) => {
    const user = await usersService.assignUserShift(req.params.id as string, req.body.shiftId)
    res.json({ data: user })
  },
)
