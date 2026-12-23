import { Router, type Response } from 'express'
import { BD_ROLES } from '@agencyos/types'
import type { AuthRequest } from '../../shared/middleware/auth'
import { requireRole } from '../../shared/middleware/roles'
import { logger } from '../../shared/lib/logger'
import { ExternalRecordingError } from './external-recording-client'
import {
  getExternalRecording,
  requestExternalRecording,
  stopExternalRecording,
  retryExternalRecording,
} from './external-recording.service'

export const externalRecordingRouter = Router({ mergeParams: true })

function handler(action: typeof getExternalRecording) {
  return async (req: AuthRequest, res: Response) => {
    try {
      const result = await action(req.params.id as string, {
        userId: req.user!.userId,
        role: req.user!.role,
      })
      res.json({ data: result })
    } catch (error) {
      if (error instanceof ExternalRecordingError) {
        res.status(error.status).json({ error: { code: error.code, message: error.message } })
        return
      }
      logger.error({ meetingId: req.params.id }, 'External recording request failed')
      res
        .status(500)
        .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to manage external recording' } })
    }
  }
}

externalRecordingRouter.get('/', handler(getExternalRecording))
externalRecordingRouter.post(
  '/',
  requireRole('OWNER', ...BD_ROLES),
  handler(requestExternalRecording),
)
externalRecordingRouter.post(
  '/stop',
  requireRole('OWNER', ...BD_ROLES),
  handler(stopExternalRecording),
)
externalRecordingRouter.post(
  '/retry',
  requireRole('OWNER', ...BD_ROLES),
  handler(retryExternalRecording),
)
