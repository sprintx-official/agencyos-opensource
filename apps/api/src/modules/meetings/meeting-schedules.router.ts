import { Router, Response } from 'express'
import {
  createMeetingScheduleExceptionSchema,
  createMeetingScheduleSchema,
  meetingScheduleMonthQuerySchema,
  updateMeetingScheduleSchema,
} from '@agencyos/validation'
import { authenticate, AuthRequest } from '../../shared/middleware/auth'
import { clientGate } from '../../shared/middleware/client-gate'
import { requireRole } from '../../shared/middleware/roles'
import { validate } from '../../shared/middleware/validate'
import { logger } from '../../shared/lib/logger'
import * as service from './meeting-schedules.service'
import {
  ScheduleDateRangeError,
  ScheduleParticipantsError,
  ScheduleTeamError,
} from './meeting-schedules.service'

export const meetingSchedulesRouter = Router()

meetingSchedulesRouter.use(authenticate)
meetingSchedulesRouter.use(clientGate({ allow: 'team-only' }))

function sendScheduleError(res: Response, err: unknown, fallback: string) {
  if (err instanceof ScheduleParticipantsError) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: err.message } })
    return
  }
  if (err instanceof ScheduleTeamError) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: err.message } })
    return
  }
  if (err instanceof ScheduleDateRangeError) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: err.message } })
    return
  }
  logger.error(err)
  res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: fallback } })
}

meetingSchedulesRouter.get(
  '/',
  requireRole('OWNER', 'HR'),
  async (req: AuthRequest, res: Response) => {
    try {
      const data = await service.listMeetingSchedules({
        userId: req.user!.userId,
        role: req.user!.role,
      })
      res.json({ data })
    } catch (err) {
      sendScheduleError(res, err, 'Failed to fetch meeting schedules')
    }
  },
)

meetingSchedulesRouter.post(
  '/',
  requireRole('OWNER', 'HR'),
  validate(createMeetingScheduleSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const data = await service.createMeetingSchedule({
        input: req.body,
        createdById: req.user!.userId,
      })
      res.status(201).json({ data })
    } catch (err) {
      sendScheduleError(res, err, 'Failed to create meeting schedule')
    }
  },
)

meetingSchedulesRouter.put(
  '/:id',
  requireRole('OWNER', 'HR'),
  validate(updateMeetingScheduleSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const data = await service.updateMeetingSchedule({
        id: req.params.id as string,
        input: req.body,
        userId: req.user!.userId,
        role: req.user!.role,
      })
      if (!data) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Schedule not found' } })
        return
      }
      res.json({ data })
    } catch (err) {
      sendScheduleError(res, err, 'Failed to update meeting schedule')
    }
  },
)

meetingSchedulesRouter.delete(
  '/:id',
  requireRole('OWNER', 'HR'),
  async (req: AuthRequest, res: Response) => {
    try {
      const deleted = await service.softDeleteMeetingSchedule({
        id: req.params.id as string,
        userId: req.user!.userId,
        role: req.user!.role,
      })
      if (!deleted) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Schedule not found' } })
        return
      }
      res.json({ data: { message: 'Schedule deleted' } })
    } catch (err) {
      sendScheduleError(res, err, 'Failed to delete meeting schedule')
    }
  },
)

meetingSchedulesRouter.get(
  '/exceptions',
  requireRole('OWNER', 'HR'),
  validate(meetingScheduleMonthQuerySchema, 'query'),
  async (req: AuthRequest, res: Response) => {
    try {
      const data = await service.listScheduleExceptions({
        month: (req.query as unknown as { month: string }).month,
        userId: req.user!.userId,
        role: req.user!.role,
      })
      res.json({ data })
    } catch (err) {
      sendScheduleError(res, err, 'Failed to fetch schedule exceptions')
    }
  },
)

meetingSchedulesRouter.post(
  '/exceptions/global',
  requireRole('OWNER'),
  validate(createMeetingScheduleExceptionSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const data = await service.createGlobalException({
        input: req.body,
        createdById: req.user!.userId,
      })
      res.status(201).json({ data })
    } catch (err) {
      sendScheduleError(res, err, 'Failed to create global schedule exception')
    }
  },
)

meetingSchedulesRouter.get(
  '/:id',
  requireRole('OWNER', 'HR'),
  async (req: AuthRequest, res: Response) => {
    try {
      const data = await service.getMeetingSchedule({
        id: req.params.id as string,
        userId: req.user!.userId,
        role: req.user!.role,
      })
      if (!data) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Schedule not found' } })
        return
      }
      res.json({ data })
    } catch (err) {
      sendScheduleError(res, err, 'Failed to fetch meeting schedule')
    }
  },
)

meetingSchedulesRouter.delete(
  '/exceptions/global/:exceptionId',
  requireRole('OWNER'),
  async (req: AuthRequest, res: Response) => {
    try {
      const deleted = await service.deleteGlobalException(req.params.exceptionId as string)
      if (!deleted) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Exception not found' } })
        return
      }
      res.json({ data: { message: 'Global exception deleted' } })
    } catch (err) {
      sendScheduleError(res, err, 'Failed to delete global schedule exception')
    }
  },
)

meetingSchedulesRouter.post(
  '/:id/exceptions',
  requireRole('OWNER', 'HR'),
  validate(createMeetingScheduleExceptionSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const data = await service.createScheduleException({
        scheduleId: req.params.id as string,
        input: req.body,
        userId: req.user!.userId,
        role: req.user!.role,
      })
      if (!data) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Schedule not found' } })
        return
      }
      res.status(201).json({ data })
    } catch (err) {
      sendScheduleError(res, err, 'Failed to create schedule exception')
    }
  },
)

meetingSchedulesRouter.delete(
  '/:id/exceptions/:exceptionId',
  requireRole('OWNER', 'HR'),
  async (req: AuthRequest, res: Response) => {
    try {
      const deleted = await service.deleteScheduleException({
        scheduleId: req.params.id as string,
        exceptionId: req.params.exceptionId as string,
        userId: req.user!.userId,
        role: req.user!.role,
      })
      if (!deleted) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Exception not found' } })
        return
      }
      res.json({ data: { message: 'Exception deleted' } })
    } catch (err) {
      sendScheduleError(res, err, 'Failed to delete schedule exception')
    }
  },
)
