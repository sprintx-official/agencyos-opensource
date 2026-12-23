import { Router, Response } from 'express'
import { BD_ROLES } from '@agencyos/types'
import { AuthRequest } from '../../shared/middleware/auth'
import { requireRole } from '../../shared/middleware/roles'
import { validate } from '../../shared/middleware/validate'
import { updateTranscriptSchema } from '@agencyos/validation'
import { logger } from '../../shared/lib/logger'
import * as meetingsService from './meetings.service'
import * as meetingsMediaService from './meetings-media.service'

export const meetingsMediaRouter = Router()

meetingsMediaRouter.put(
  '/:id/transcript',
  requireRole('OWNER', ...BD_ROLES),
  validate(updateTranscriptSchema),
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
      const { transcript, keyOutcomes } = req.body
      const meeting = await meetingsMediaService.updateTranscript(id, transcript, keyOutcomes)
      res.json({ data: meeting })
    } catch (err) {
      logger.error(err)
      res
        .status(500)
        .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to update transcript' } })
    }
  },
)

meetingsMediaRouter.post(
  '/:id/transcript/generate',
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
      const result = await meetingsMediaService.generateTranscript(id)
      if (result === 'NO_RECORDING') {
        res.status(400).json({
          error: {
            code: 'NO_RECORDING',
            message: 'Upload a recording before generating a transcript',
          },
        })
        return
      }
      if (result === 'EXTRACTOR_UNAVAILABLE') {
        res.status(503).json({
          error: {
            code: 'EXTRACTOR_UNAVAILABLE',
            message: 'Transcription service is not available',
          },
        })
        return
      }
      res.status(202).json({ data: result })
    } catch (err) {
      logger.error(err)
      res.status(500).json({
        error: { code: 'INTERNAL_ERROR', message: 'Failed to start transcript generation' },
      })
    }
  },
)

meetingsMediaRouter.get('/:id/recording-url', async (req: AuthRequest, res: Response) => {
  try {
    const url = await meetingsMediaService.getRecordingUrl(
      req.params.id as string,
      req.user!.userId,
      req.user!.role,
    )
    if (!url) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Recording not found' } })
      return
    }
    res.json({ data: { url, expiresIn: 3600 } })
  } catch (err) {
    logger.error(err)
    res
      .status(500)
      .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to generate recording URL' } })
  }
})

meetingsMediaRouter.delete(
  '/:id/recording',
  requireRole('OWNER', ...BD_ROLES),
  async (req: AuthRequest, res: Response) => {
    try {
      const result = await meetingsMediaService.deleteRecording(
        req.params.id as string,
        req.user!.userId,
        req.user!.role,
      )
      if (!result) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Meeting not found' } })
        return
      }
      res.json({ message: 'Recording deleted' })
    } catch (err) {
      logger.error(err)
      res
        .status(500)
        .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to delete recording' } })
    }
  },
)
