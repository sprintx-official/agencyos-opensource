import { Response, Router } from 'express'
import { BD_ROLES } from '@agencyos/types'
import {
  meetingRecordingUploadAbortSchema,
  meetingRecordingUploadCompleteSchema,
  meetingRecordingUploadInitSchema,
  meetingRecordingUploadPartUrlSchema,
} from '@agencyos/validation'
import { logger } from '../../shared/lib/logger'
import { AuthRequest } from '../../shared/middleware/auth'
import { requireRole } from '../../shared/middleware/roles'
import { validate } from '../../shared/middleware/validate'
import {
  abortMeetingRecordingUpload,
  completeMeetingRecordingUpload,
  initiateMeetingRecordingUpload,
  MeetingRecordingUploadError,
  signMeetingRecordingPart,
} from './meetings-recording-upload.service'

export const meetingsRecordingUploadRouter = Router({ mergeParams: true })

meetingsRecordingUploadRouter.use(requireRole('OWNER', ...BD_ROLES))

function actor(req: AuthRequest) {
  return { userId: req.user!.userId, role: req.user!.role }
}

function handleUploadError(err: unknown, res: Response, fallbackMessage: string) {
  if (err instanceof MeetingRecordingUploadError) {
    const statusByCode = {
      NOT_FOUND: 404,
      INVALID_UPLOAD: 400,
      INVALID_OBJECT: 400,
      STORAGE_ERROR: 502,
    } as const
    res.status(statusByCode[err.code]).json({
      error: { code: err.code, message: err.message },
    })
    return
  }

  logger.error(err)
  res.status(500).json({
    error: { code: 'INTERNAL_ERROR', message: fallbackMessage },
  })
}

meetingsRecordingUploadRouter.post(
  '/uploads',
  validate(meetingRecordingUploadInitSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const upload = await initiateMeetingRecordingUpload(
        req.params.id as string,
        req.body,
        actor(req),
      )
      res.status(201).json({ data: upload })
    } catch (err) {
      handleUploadError(err, res, 'Failed to start recording upload')
    }
  },
)

meetingsRecordingUploadRouter.post(
  '/uploads/part-url',
  validate(meetingRecordingUploadPartUrlSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const result = await signMeetingRecordingPart(
        { meetingId: req.params.id as string, ...req.body },
        actor(req),
      )
      res.json({ data: result })
    } catch (err) {
      handleUploadError(err, res, 'Failed to sign recording upload part')
    }
  },
)

meetingsRecordingUploadRouter.post(
  '/uploads/complete',
  validate(meetingRecordingUploadCompleteSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const meeting = await completeMeetingRecordingUpload(
        { meetingId: req.params.id as string, ...req.body },
        actor(req),
      )
      res.json({ data: meeting })
    } catch (err) {
      handleUploadError(err, res, 'Failed to complete recording upload')
    }
  },
)

meetingsRecordingUploadRouter.post(
  '/uploads/abort',
  validate(meetingRecordingUploadAbortSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      await abortMeetingRecordingUpload(
        { meetingId: req.params.id as string, ...req.body },
        actor(req),
      )
      res.status(204).send()
    } catch (err) {
      handleUploadError(err, res, 'Failed to abort recording upload')
    }
  },
)
