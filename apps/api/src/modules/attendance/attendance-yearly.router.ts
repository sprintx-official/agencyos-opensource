import { Router, type Response } from 'express'
import { z } from 'zod'
import type { AuthRequest } from '../../shared/middleware/auth'
import { validate } from '../../shared/middleware/validate'
import { validatedQuery } from '../_shared/validated-query'
import { getYearlyAttendance } from './attendance-yearly.service'

export const yearlyAttendanceRouter = Router()
const querySchema = z.object({
  year: z.coerce.number().int().min(2000).max(2100),
  userId: z.string().uuid().optional(),
})

yearlyAttendanceRouter.get(
  '/year',
  validate(querySchema, 'query'),
  async (req: AuthRequest, res: Response) => {
    const query = validatedQuery(req, querySchema)
    const actor = req.user!
    const userId = query.userId ?? actor.userId
    if (userId !== actor.userId && actor.role !== 'HR' && actor.role !== 'OWNER') {
      res.status(403).json({
        error: { code: 'FORBIDDEN', message: 'You can only view your own yearly report.' },
      })
      return
    }
    const data = await getYearlyAttendance(userId, query.year)
    if (!data) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Team member not found.' } })
      return
    }
    res.json({ data })
  },
)
