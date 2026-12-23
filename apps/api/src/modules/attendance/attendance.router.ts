import { Router, type Response } from 'express'
import { authenticate, type AuthRequest } from '../../shared/middleware/auth'
import { clientGate } from '../../shared/middleware/client-gate'
import { requireRole } from '../../shared/middleware/roles'
import { validate } from '../../shared/middleware/validate'
import { logger } from '../../shared/lib/logger'
import {
  checkInSchema,
  breakEndSchema,
  patchRecordSchema,
  patchSegmentSchema,
  patchBreakSchema,
  dailyQuerySchema,
  weeklyQuerySchema,
  monthlyQuerySchema,
  teamMonthlyQuerySchema,
  markLeaveSchema,
  createAttendanceSchema,
  createBreakSchema,
} from '@agencyos/validation'
import * as service from './attendance.service'
import * as team from './attendance.team.service'
import * as hr from './attendance.hr.service'
import * as self from './attendance.self.service'
import * as chatStatus from './attendance.chat-status.service'
import { validatedQuery } from '../_shared/validated-query'
import { AttendanceConflictError } from './attendance.service'
import { attendanceTrackingRouter } from './attendance-tracking.router'
import { yearlyAttendanceRouter } from './attendance-yearly.router'
import { holidaysRouter } from './holidays.router'

export const attendanceRouter = Router()
attendanceRouter.use(authenticate)
attendanceRouter.use(clientGate({ allow: 'team-only' }))
attendanceRouter.use(yearlyAttendanceRouter)
attendanceRouter.use(attendanceTrackingRouter)
attendanceRouter.use(holidaysRouter)

function handleConflict(err: unknown, res: Response): boolean {
  if (err instanceof AttendanceConflictError) {
    const status = err.code === 'NOT_FOUND' ? 404 : 409
    res.status(status).json({ error: { code: err.code, message: err.message } })
    return true
  }
  return false
}

attendanceRouter.post(
  '/check-in',
  validate(checkInSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const r = await service.checkIn(req.user!.userId, req.body.location)
      res.status(201).json({ data: r })
    } catch (err) {
      if (handleConflict(err, res)) return
      logger.error({ err }, 'check-in failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Check-in failed' } })
    }
  },
)

attendanceRouter.post('/break/start', async (req: AuthRequest, res: Response) => {
  try {
    const r = await service.startBreak(req.user!.userId)
    res.json({ data: r })
  } catch (err) {
    if (handleConflict(err, res)) return
    logger.error({ err }, 'start-break failed')
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Break start failed' } })
  }
})

attendanceRouter.post(
  '/break/end',
  validate(breakEndSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const r = await service.endBreak(req.user!.userId, req.body.location)
      res.json({ data: r })
    } catch (err) {
      if (handleConflict(err, res)) return
      logger.error({ err }, 'end-break failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Break end failed' } })
    }
  },
)

attendanceRouter.post('/check-out', async (req: AuthRequest, res: Response) => {
  try {
    const r = await service.checkOut(req.user!.userId)
    res.json({ data: r })
  } catch (err) {
    if (handleConflict(err, res)) return
    logger.error({ err }, 'check-out failed')
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Check-out failed' } })
  }
})

attendanceRouter.get('/me/today', async (req: AuthRequest, res: Response) => {
  const r = await service.getMyToday(req.user!.userId)
  res.json({ data: r })
})

attendanceRouter.get(
  '/me',
  validate(dailyQuerySchema, 'query'),
  async (req: AuthRequest, res: Response) => {
    const { date } = validatedQuery(req, dailyQuerySchema)
    res.json({ data: await service.getMyByDate(req.user!.userId, date) })
  },
)

attendanceRouter.get(
  '/me/month',
  validate(monthlyQuerySchema, 'query'),
  async (req: AuthRequest, res: Response) => {
    const { month } = validatedQuery(req, monthlyQuerySchema)
    res.json({ data: await self.getMyMonth(req.user!.userId, month) })
  },
)

attendanceRouter.get(
  '/me/week',
  validate(weeklyQuerySchema, 'query'),
  async (req: AuthRequest, res: Response) => {
    const { weekStart } = validatedQuery(req, weeklyQuerySchema)
    res.json({ data: await self.getMyWeek(req.user!.userId, weekStart) })
  },
)

attendanceRouter.get('/users/:userId/today-status', async (req: AuthRequest, res: Response) => {
  const userId = req.params.userId as string
  const status = await chatStatus.getTeamMemberChatStatus(userId)
  if (status === undefined) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Team member not found' } })
    return
  }
  res.json({ data: { status } })
})

attendanceRouter.get(
  '/team',
  requireRole('HR', 'OWNER'),
  validate(dailyQuerySchema, 'query'),
  async (req: AuthRequest, res: Response) => {
    res.json({ data: await team.getTeamDaily(validatedQuery(req, dailyQuerySchema).date) })
  },
)

attendanceRouter.get(
  '/team/week',
  requireRole('HR', 'OWNER'),
  validate(weeklyQuerySchema, 'query'),
  async (req: AuthRequest, res: Response) => {
    res.json({ data: await team.getTeamWeekly(validatedQuery(req, weeklyQuerySchema).weekStart) })
  },
)

attendanceRouter.get(
  '/team/month',
  requireRole('HR', 'OWNER'),
  validate(teamMonthlyQuerySchema, 'query'),
  async (req: AuthRequest, res: Response) => {
    const { month, userId } = validatedQuery(req, teamMonthlyQuerySchema)
    res.json({ data: await team.getTeamMonthly(month, userId ? [userId] : undefined) })
  },
)

attendanceRouter.get(
  '/team/:userId',
  requireRole('HR', 'OWNER'),
  validate(dailyQuerySchema, 'query'),
  async (req: AuthRequest, res: Response) => {
    const { date } = validatedQuery(req, dailyQuerySchema)
    res.json({ data: await service.getMyByDate(req.params.userId as string, date) })
  },
)

attendanceRouter.patch(
  '/:id',
  requireRole('HR', 'OWNER'),
  validate(patchRecordSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const id = req.params.id as string
      const body = req.body as { checkedOutAt: string; note?: string | null }
      const after = await hr.setCheckoutTime(
        req.user!.userId,
        id,
        new Date(body.checkedOutAt),
        body.note ?? null,
      )
      res.json({ data: after })
    } catch (err) {
      if (handleConflict(err, res)) return
      logger.error({ err }, 'patch attendance record failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Update failed' } })
    }
  },
)

attendanceRouter.patch(
  '/:id/segments/:segmentId',
  requireRole('HR', 'OWNER'),
  validate(patchSegmentSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const data = {
        location: req.body.location,
        startedAt: req.body.startedAt ? new Date(req.body.startedAt) : undefined,
        endedAt:
          req.body.endedAt === null
            ? null
            : req.body.endedAt
              ? new Date(req.body.endedAt)
              : undefined,
      }
      const after = await hr.patchSegment(
        req.user!.userId,
        req.params.id as string,
        req.params.segmentId as string,
        data,
      )
      res.json({ data: after })
    } catch (err) {
      if (handleConflict(err, res)) return
      logger.error({ err }, 'patch segment failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Update failed' } })
    }
  },
)

attendanceRouter.post(
  '/:id/breaks',
  requireRole('HR', 'OWNER'),
  validate(createBreakSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const after = await hr.createBreak(req.user!.userId, req.params.id as string, {
        startedAt: new Date(req.body.startedAt),
        endedAt: new Date(req.body.endedAt),
      })
      res.status(201).json({ data: after })
    } catch (err) {
      if (handleConflict(err, res)) return
      logger.error({ err }, 'create break failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Create break failed' } })
    }
  },
)

attendanceRouter.patch(
  '/:id/breaks/:breakId',
  requireRole('HR', 'OWNER'),
  validate(patchBreakSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const data = {
        startedAt: req.body.startedAt ? new Date(req.body.startedAt) : undefined,
        endedAt:
          req.body.endedAt === null
            ? null
            : req.body.endedAt
              ? new Date(req.body.endedAt)
              : undefined,
      }
      const after = await hr.patchBreak(
        req.user!.userId,
        req.params.id as string,
        req.params.breakId as string,
        data,
      )
      res.json({ data: after })
    } catch (err) {
      if (handleConflict(err, res)) return
      logger.error({ err }, 'patch break failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Update failed' } })
    }
  },
)

attendanceRouter.post(
  '/:id/no-show',
  requireRole('HR', 'OWNER'),
  async (req: AuthRequest, res: Response) => {
    try {
      const after = await hr.markNoShow(req.user!.userId, req.params.id as string)
      res.json({ data: after })
    } catch (err) {
      if (handleConflict(err, res)) return
      logger.error({ err }, 'mark no-show failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Update failed' } })
    }
  },
)

attendanceRouter.post(
  '/records',
  requireRole('HR', 'OWNER'),
  validate(createAttendanceSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const r = await hr.createAttendanceRecord(req.user!.userId, req.body)
      res.status(201).json({ data: r })
    } catch (err) {
      if (handleConflict(err, res)) return
      logger.error({ err }, 'create attendance failed')
      res
        .status(500)
        .json({ error: { code: 'INTERNAL_ERROR', message: 'Create attendance failed' } })
    }
  },
)

attendanceRouter.post(
  '/leave',
  requireRole('HR', 'OWNER'),
  validate(markLeaveSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const after = await hr.markLeave(req.user!.userId, req.body)
      res.json({ data: after })
    } catch (err) {
      if (handleConflict(err, res)) return
      logger.error({ err }, 'mark leave failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Mark leave failed' } })
    }
  },
)

attendanceRouter.delete(
  '/:id/leave',
  requireRole('HR', 'OWNER'),
  async (req: AuthRequest, res: Response) => {
    try {
      await hr.clearLeave(req.user!.userId, req.params.id as string)
      res.status(204).end()
    } catch (err) {
      if (handleConflict(err, res)) return
      logger.error({ err }, 'clear leave failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Clear leave failed' } })
    }
  },
)
