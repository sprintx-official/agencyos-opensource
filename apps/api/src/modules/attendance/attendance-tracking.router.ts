import { Router, type Response } from 'express'
import { z } from 'zod'
import type { AuthRequest } from '../../shared/middleware/auth'
import { requireRole } from '../../shared/middleware/roles'
import { validate } from '../../shared/middleware/validate'
import { signUserAvatar, signUserAvatars } from '../../shared/lib/avatar'
import { logger } from '../../shared/lib/logger'
import { listAttendanceTracking, updateAttendanceTracking } from './attendance-tracking.service'

export const attendanceTrackingRouter = Router()
attendanceTrackingRouter.use('/tracking', requireRole('HR', 'OWNER'))
attendanceTrackingRouter.get('/tracking', async (_req, res: Response) => {
  try {
    res.json({ data: await signUserAvatars(await listAttendanceTracking()) })
  } catch (err) {
    logger.error({ err }, 'attendance tracking list failed')
    res
      .status(500)
      .json({ error: { code: 'INTERNAL_ERROR', message: 'Could not load attendance preferences' } })
  }
})
attendanceTrackingRouter.patch(
  '/tracking/:userId',
  validate(z.object({ userId: z.string().uuid() }), 'params'),
  validate(z.object({ attendanceTracked: z.boolean() }).strict()),
  async (req: AuthRequest, res: Response) => {
    try {
      const user = await updateAttendanceTracking(
        req.user!.userId,
        req.params.userId as string,
        req.body.attendanceTracked,
      )
      if (!user) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Employee not found' } })
        return
      }
      res.json({ data: await signUserAvatar(user) })
    } catch (err) {
      logger.error({ err }, 'attendance tracking update failed')
      res.status(500).json({
        error: { code: 'INTERNAL_ERROR', message: 'Could not save attendance preference' },
      })
    }
  },
)
