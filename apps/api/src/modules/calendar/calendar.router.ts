import { Router, Response } from 'express'
import type { z } from 'zod'
import { CalendarEventType } from '@prisma/client'
import { BD_ROLES } from '@agencyos/types'
import { authenticate, AuthRequest } from '../../shared/middleware/auth'
import { clientGate } from '../../shared/middleware/client-gate'
import { requireRole } from '../../shared/middleware/roles'
import { validate } from '../../shared/middleware/validate'
import {
  createCalendarEventSchema,
  createMessageReminderSchema,
  updateCalendarEventSchema,
  timelineQuerySchema,
  availabilityQuerySchema,
} from '@agencyos/validation'
import { logger } from '../../shared/lib/logger'
import {
  getTimeline,
  createCalendarEvent,
  updateCalendarEvent,
  softDeleteCalendarEvent,
  findCalendarEvent,
} from './calendar.service'
import { checkProjectAccess } from '../../shared/access/project-access'
import { getBusyBlocks } from './calendar.availability'
import { createMessageReminder, MessageReminderError } from './calendar-message-reminders.service'
import { CalendarEventValidationError } from './calendar.assignees'
import type { UserRole } from '@agencyos/types'

const MAX_AVAILABILITY_MS = 31 * 24 * 60 * 60 * 1000

export const calendarRouter = Router()

calendarRouter.use(authenticate)
calendarRouter.use(clientGate({ allow: 'team-only' }))

calendarRouter.get(
  '/timeline',
  validate(timelineQuerySchema, 'query'),
  async (req: AuthRequest, res: Response) => {
    try {
      const { start, end, sources, projectId, assignedTo, showCompleted } =
        req.query as unknown as z.infer<typeof timelineQuerySchema>

      if (projectId && req.user!.role !== 'OWNER') {
        const allowed = await checkProjectAccess(req.user!.userId, req.user!.role, projectId)
        if (!allowed) {
          res
            .status(403)
            .json({ error: { code: 'FORBIDDEN', message: 'Project is not accessible' } })
          return
        }
      }

      const items = await getTimeline({
        userId: req.user!.userId,
        role: req.user!.role as UserRole,
        start,
        end,
        sources,
        projectId,
        assignedTo,
        showCompleted,
      })

      res.json({ data: items })
    } catch (err) {
      logger.error(
        { err, userId: req.user?.userId, query: req.query },
        'GET /calendar/timeline failed',
      )
      res
        .status(500)
        .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch timeline' } })
    }
  },
)

calendarRouter.get(
  '/availability',
  validate(availabilityQuerySchema, 'query'),
  async (req: AuthRequest, res: Response) => {
    try {
      const { userIds, start, end } = req.query as unknown as z.infer<
        typeof availabilityQuerySchema
      >
      const startDate = new Date(start)
      const endDate = new Date(end)
      if (endDate <= startDate || endDate.getTime() - startDate.getTime() > MAX_AVAILABILITY_MS) {
        res.status(400).json({
          error: { code: 'VALIDATION_ERROR', message: 'Range must be between 0 and 31 days' },
        })
        return
      }

      res.json({ data: await getBusyBlocks(userIds, startDate, endDate) })
    } catch (err) {
      logger.error(
        { err, userId: req.user?.userId, query: req.query },
        'GET /calendar/availability failed',
      )
      res
        .status(500)
        .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch availability' } })
    }
  },
)

calendarRouter.post(
  '/message-reminders',
  requireRole('OWNER', ...BD_ROLES, 'HR', 'BUILDER'),
  validate(createMessageReminderSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const event = await createMessageReminder({
        userId: req.user!.userId,
        role: req.user!.role,
        ...req.body,
      })
      res.status(201).json({ data: event })
    } catch (err) {
      if (err instanceof MessageReminderError) {
        res.status(err.status).json({ error: { code: err.code, message: err.message } })
        return
      }
      logger.error({ err, userId: req.user?.userId }, 'POST /calendar/message-reminders failed')
      res
        .status(500)
        .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to create reminder' } })
    }
  },
)

calendarRouter.get('/events/:id', async (req: AuthRequest, res: Response) => {
  try {
    const event = await findCalendarEvent(
      req.params.id as string,
      req.user!.userId,
      req.user!.role as UserRole,
    )
    if (!event) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Event not found' } })
      return
    }
    res.json({ data: event })
  } catch (err) {
    logger.error(
      { err, userId: req.user?.userId, eventId: req.params.id },
      'GET /calendar/events/:id failed',
    )
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch event' } })
  }
})

calendarRouter.post(
  '/events',
  requireRole('OWNER', ...BD_ROLES, 'HR'),
  validate(createCalendarEventSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const event = await createCalendarEvent(req.body, req.user!.userId)
      res.status(201).json({ data: event })
    } catch (err) {
      if (err instanceof CalendarEventValidationError) {
        res.status(err.status).json({ error: { code: err.code, message: err.message } })
        return
      }
      logger.error({ err, userId: req.user?.userId }, 'POST /calendar/events failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to create event' } })
    }
  },
)

calendarRouter.put(
  '/events/:id',
  requireRole('OWNER', ...BD_ROLES, 'HR'),
  validate(updateCalendarEventSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const existing = await findCalendarEvent(
        req.params.id as string,
        req.user!.userId,
        req.user!.role as UserRole,
      )
      if (!existing) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Event not found' } })
        return
      }
      const event = await updateCalendarEvent(
        req.params.id as string,
        req.body,
        existing.type as CalendarEventType,
      )
      res.json({ data: event })
    } catch (err) {
      if (err instanceof CalendarEventValidationError) {
        res.status(err.status).json({ error: { code: err.code, message: err.message } })
        return
      }
      logger.error(
        { err, userId: req.user?.userId, eventId: req.params.id },
        'PUT /calendar/events/:id failed',
      )
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to update event' } })
    }
  },
)

calendarRouter.delete(
  '/events/:id',
  requireRole('OWNER', ...BD_ROLES, 'HR'),
  async (req: AuthRequest, res: Response) => {
    try {
      const existing = await findCalendarEvent(
        req.params.id as string,
        req.user!.userId,
        req.user!.role as UserRole,
      )
      if (!existing) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Event not found' } })
        return
      }
      await softDeleteCalendarEvent(req.params.id as string)
      res.json({ message: 'Event deleted' })
    } catch (err) {
      logger.error(
        { err, userId: req.user?.userId, eventId: req.params.id },
        'DELETE /calendar/events/:id failed',
      )
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to delete event' } })
    }
  },
)
