import { Router, Response } from 'express'
import { BD_ROLES } from '@agencyos/types'
import { authenticate, AuthRequest } from '../../shared/middleware/auth'
import { clientGate } from '../../shared/middleware/client-gate'
import { requireRole } from '../../shared/middleware/roles'
import { validate } from '../../shared/middleware/validate'
import {
  createMeetingSchema,
  updateMeetingSchema,
  addMeetingAttendeeSchema,
  updateMeetingWorkspaceSchema,
} from '@agencyos/validation'
import { logger } from '../../shared/lib/logger'
import { withSignedAvatars } from '../../shared/middleware/sign-avatars'
import * as meetingsService from './meetings.service'
import { listMeetings } from './meetings-list.service'
import * as attendeesService from './meeting-attendees.service'
import { actionItemsRouter } from './action-items.router'
import { meetingSchedulesRouter } from './meeting-schedules.router'
import { meetingsMediaRouter } from './meetings-media.router'
import { meetingsRecordingUploadRouter } from './meetings-recording-upload.router'
import {
  ensureScheduledMeetingHuddle,
  ScheduledMeetingHuddleError,
} from './scheduled-huddle.service'
import { normalizeMeetingListQuery } from './meetings.query'
import { isCallsEnabled } from '../calls/calls.livekit-client'
import { externalRecordingRouter } from './external-recording.router'
import { quickRecordingRouter } from './quick-recording.router'

export const meetingRouter = Router()

meetingRouter.use(authenticate)
meetingRouter.use(clientGate({ allow: 'team-only' }))
meetingRouter.use(requireRole('OWNER', 'HR', ...BD_ROLES, 'BUILDER'))
meetingRouter.use('/schedules', meetingSchedulesRouter)
meetingRouter.use('/record-now', quickRecordingRouter)
meetingRouter.use('/:id/external-recording', externalRecordingRouter)
meetingRouter.use('/:id/action-items', actionItemsRouter)
meetingRouter.use('/:id/recording', meetingsRecordingUploadRouter)
meetingRouter.use('/', meetingsMediaRouter)

meetingRouter.get('/', async (req: AuthRequest, res: Response) => {
  try {
    const {
      page,
      limit,
      search,
      accountId,
      projectId,
      meetingType,
      platform,
      dateFrom,
      dateTo,
      participantUserId,
      participantTeamId,
      participantContactId,
      scheduled,
      scheduleId,
    } = normalizeMeetingListQuery(req.query)
    const { data, total } = await listMeetings({
      userId: req.user!.userId,
      role: req.user!.role,
      page,
      limit,
      search,
      accountId,
      projectId,
      meetingType,
      platform,
      dateFrom,
      dateTo,
      upcoming: req.query.upcoming === 'true',
      past: req.query.past === 'true',
      hasTranscript: req.query.hasTranscript === 'true',
      hasRecording: req.query.hasRecording === 'true',
      scheduled,
      scheduleId,
      participantUserId,
      participantTeamId,
      participantContactId,
    })
    res.json({
      data: await withSignedAvatars(data),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    })
  } catch (err) {
    logger.error(err)
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch meetings' } })
  }
})

meetingRouter.post('/:id/join-huddle', async (req: AuthRequest, res: Response) => {
  try {
    if (!isCallsEnabled) {
      res.status(503).json({
        error: { code: 'CALLS_DISABLED', message: 'Native calls are unavailable' },
      })
      return
    }
    const data = await ensureScheduledMeetingHuddle({
      meetingId: req.params.id as string,
      userId: req.user!.userId,
      role: req.user!.role,
    })
    res.json({ data })
  } catch (err) {
    if (err instanceof ScheduledMeetingHuddleError) {
      const status = (
        { NOT_FOUND: 404, FORBIDDEN: 403, CALLS_DISABLED: 503, HUDDLE_ENDED: 409 } as const
      )[err.code]
      res.status(status).json({ error: { code: err.code, message: err.message } })
      return
    }
    logger.error(err)
    res
      .status(500)
      .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to join meeting huddle' } })
  }
})

meetingRouter.get('/stats', async (req: AuthRequest, res: Response) => {
  try {
    const data = await meetingsService.getMeetingStats(req.user!.userId, req.user!.role)
    res.json({ data })
  } catch (err) {
    logger.error(err)
    res
      .status(500)
      .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch meeting stats' } })
  }
})

meetingRouter.get('/:id', async (req: AuthRequest, res: Response) => {
  try {
    const meeting = await meetingsService.getMeetingById(
      req.params.id as string,
      req.user!.userId,
      req.user!.role,
    )
    if (!meeting) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Meeting not found' } })
      return
    }
    res.json({ data: await withSignedAvatars(meeting) })
  } catch (err) {
    logger.error(err)
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch meeting' } })
  }
})

meetingRouter.post(
  '/',
  requireRole('OWNER', ...BD_ROLES),
  validate(createMeetingSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const meeting = await meetingsService.createMeeting(req.body, req.user!.userId)
      res.status(201).json({ data: await withSignedAvatars(meeting) })
    } catch (err) {
      logger.error(err)
      res
        .status(500)
        .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to create meeting' } })
    }
  },
)

meetingRouter.put(
  '/:id',
  requireRole('OWNER', ...BD_ROLES),
  validate(updateMeetingSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const id = req.params.id as string
      const existing = await meetingsService.findMeetingForEdit(
        id,
        req.user!.userId,
        req.user!.role,
      )
      if (!existing) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Meeting not found' } })
        return
      }
      const meeting = await meetingsService.updateMeeting(id, req.body)
      res.json({ data: await withSignedAvatars(meeting) })
    } catch (err) {
      logger.error(err)
      res
        .status(500)
        .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to update meeting' } })
    }
  },
)

meetingRouter.patch(
  '/:id/workspace',
  requireRole('OWNER', ...BD_ROLES, 'BUILDER'),
  validate(updateMeetingWorkspaceSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const id = req.params.id as string
      const existing = await meetingsService.findMeetingForEdit(
        id,
        req.user!.userId,
        req.user!.role,
      )
      if (!existing) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Meeting not found' } })
        return
      }
      const meeting = await meetingsService.updateMeetingWorkspace(id, req.body)
      res.json({ data: await withSignedAvatars(meeting) })
    } catch (err) {
      logger.error(err)
      res
        .status(500)
        .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to update meeting workspace' } })
    }
  },
)

meetingRouter.post(
  '/:id/start',
  requireRole('OWNER', ...BD_ROLES, 'BUILDER'),
  async (req: AuthRequest, res: Response) => {
    try {
      const id = req.params.id as string
      const existing = await meetingsService.findMeetingForEdit(
        id,
        req.user!.userId,
        req.user!.role,
      )
      if (!existing) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Meeting not found' } })
        return
      }
      const meeting = await meetingsService.startMeeting(id)
      res.json({ data: await withSignedAvatars(meeting) })
    } catch (err) {
      logger.error(err)
      res
        .status(500)
        .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to start meeting' } })
    }
  },
)

meetingRouter.post(
  '/:id/end',
  requireRole('OWNER', ...BD_ROLES, 'BUILDER'),
  async (req: AuthRequest, res: Response) => {
    try {
      const id = req.params.id as string
      const existing = await meetingsService.findMeetingForEdit(
        id,
        req.user!.userId,
        req.user!.role,
      )
      if (!existing) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Meeting not found' } })
        return
      }
      const meeting = await meetingsService.endMeeting(id)
      if (meeting === 'NOT_STARTED') {
        res.status(409).json({
          error: { code: 'MEETING_NOT_STARTED', message: 'Start the meeting before ending it' },
        })
        return
      }
      res.json({ data: await withSignedAvatars(meeting) })
    } catch (err) {
      logger.error(err)
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to end meeting' } })
    }
  },
)

meetingRouter.delete(
  '/:id',
  requireRole('OWNER', ...BD_ROLES),
  async (req: AuthRequest, res: Response) => {
    try {
      const id = req.params.id as string
      const existing = await meetingsService.findMeetingForEdit(
        id,
        req.user!.userId,
        req.user!.role,
      )
      if (!existing) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Meeting not found' } })
        return
      }
      await meetingsService.softDeleteMeeting(id)
      res.json({ message: 'Meeting deleted' })
    } catch (err) {
      logger.error(err)
      res
        .status(500)
        .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to delete meeting' } })
    }
  },
)

meetingRouter.post(
  '/:id/attendees',
  requireRole('OWNER', ...BD_ROLES),
  validate(addMeetingAttendeeSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const meetingId = req.params.id as string
      const { userId, accountContactId, externalName } = req.body
      const result = await attendeesService.addAttendeeToMeeting(
        meetingId,
        {
          userId,
          accountContactId,
          externalName,
        },
        req.user!.userId,
        req.user!.role,
      )
      if (result === 'MEETING_NOT_FOUND') {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Meeting not found' } })
        return
      }
      if (result === 'MISSING_IDENTITY') {
        res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Identity required' } })
        return
      }
      res.status(201).json({ data: await withSignedAvatars(result) })
    } catch (err) {
      logger.error(err)
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to add attendee' } })
    }
  },
)

meetingRouter.delete(
  '/:id/attendees/:attendeeId',
  requireRole('OWNER', ...BD_ROLES),
  async (req: AuthRequest, res: Response) => {
    try {
      const meetingId = req.params.id as string
      const attendeeId = req.params.attendeeId as string
      const meeting = await meetingsService.findMeetingBasic(
        meetingId,
        req.user!.userId,
        req.user!.role,
      )
      if (!meeting) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Meeting not found' } })
        return
      }
      const existing = await attendeesService.findAttendee(attendeeId, meetingId)
      if (!existing) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Attendee not found' } })
        return
      }
      await attendeesService.removeAttendee(attendeeId)
      res.json({ message: 'Attendee removed' })
    } catch (err) {
      logger.error(err)
      res
        .status(500)
        .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to remove attendee' } })
    }
  },
)
