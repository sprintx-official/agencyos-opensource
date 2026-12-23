import { Router, type Response } from 'express'
import { BD_ROLES } from '@agencyos/types'
import { quickMeetingRecordingSchema } from '@agencyos/validation'
import type { AuthRequest } from '../../shared/middleware/auth'
import { requireRole } from '../../shared/middleware/roles'
import { validate } from '../../shared/middleware/validate'
import { logger } from '../../shared/lib/logger'
import { ExternalRecordingError } from './external-recording-client'
import { getRecordingAvailability } from './external-recording-capacity'
import { startQuickRecording } from './quick-recording.service'

export const quickRecordingRouter = Router()
quickRecordingRouter.use(requireRole('OWNER', ...BD_ROLES))
quickRecordingRouter.get('/', async (_req, res) => {
  try {
    res.json({ data: await getRecordingAvailability() })
  } catch (error) {
    if (error instanceof ExternalRecordingError) {
      res.status(error.status).json({ error: { code: error.code, message: error.message } })
      return
    }
    logger.error('Recorder availability request failed')
    res.status(503).json({
      error: { code: 'RECORDER_UNAVAILABLE', message: 'Unable to check recorder availability' },
    })
  }
})
quickRecordingRouter.post(
  '/',
  validate(quickMeetingRecordingSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const result = await startQuickRecording(req.body, {
        userId: req.user!.userId,
        role: req.user!.role,
      })
      res.status(201).json({ data: result })
    } catch (error) {
      if (error instanceof ExternalRecordingError) {
        res.status(error.status).json({ error: { code: error.code, message: error.message } })
        return
      }
      logger.error({ requestId: req.body.requestId }, 'Quick meeting recording request failed')
      res
        .status(500)
        .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to start meeting recording' } })
    }
  },
)
