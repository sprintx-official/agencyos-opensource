import { Router, type Response } from 'express'
import {
  candidateResumeFillRequestSchema,
  hiringIdParamSchema,
  hiringResumeFillJobParamSchema,
} from '@agencyos/validation'
import { contentDispositionHeader } from '../../shared/lib/content-disposition'
import { logger } from '../../shared/lib/logger'
import { uploadFile } from '../../shared/lib/storage'
import type { AuthRequest } from '../../shared/middleware/auth'
import { validate } from '../../shared/middleware/validate'
import { upload } from '../uploads/uploads.multer'
import { isExtractorConfigured } from '../file-intelligence/worker-outcome'
import { handleHiringError, requireManager, requireTeam, viewerOf } from './hiring.access'
import { getCandidateResume } from './hiring-resume.service'
import { setCandidateResume } from './hiring.service'
import { getResumeExtraction, startResumeExtraction } from './hiring-resume-extraction.service'
import {
  enqueueCandidateResumeFill,
  getCandidateResumeFill,
  ResumeFillUnavailableError,
} from './hiring-resume-fill.service'

export const candidateResumeRouter = Router({ mergeParams: true })

candidateResumeRouter.get(
  '/fill/:jobId',
  requireManager,
  validate(hiringResumeFillJobParamSchema, 'params'),
  async (req: AuthRequest, res: Response) => {
    try {
      res.json({
        data: await getCandidateResumeFill(req.params.id as string, req.params.jobId as string),
      })
    } catch (err) {
      if (handleHiringError(err, res)) return
      logger.error({ err }, 'fetch candidate form fill job failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Form fill failed' } })
    }
  },
)

candidateResumeRouter.use(validate(hiringIdParamSchema, 'params'))

candidateResumeRouter.get(
  '/extraction',
  requireManager,
  async (req: AuthRequest, res: Response) => {
    try {
      res.json({ data: await getResumeExtraction(req.params.id as string) })
    } catch (err) {
      if (handleHiringError(err, res)) return
      logger.error({ err }, 'fetch candidate CV extraction failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Fetch failed' } })
    }
  },
)

candidateResumeRouter.post(
  '/extraction',
  requireManager,
  async (req: AuthRequest, res: Response) => {
    if (!isExtractorConfigured()) {
      res.status(503).json({
        error: { code: 'SERVICE_UNAVAILABLE', message: 'CV extraction is not configured' },
      })
      return
    }
    try {
      const current = await getResumeExtraction(req.params.id as string)
      const data = await startResumeExtraction(req.params.id as string)
      const queued = current.status === 'NOT_STARTED' || current.status === 'FAILED'
      res.status(queued ? 202 : 200).json({ data })
    } catch (err) {
      if (handleHiringError(err, res)) return
      logger.error({ err }, 'start candidate CV extraction failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Extraction failed' } })
    }
  },
)

candidateResumeRouter.post(
  '/fill',
  requireManager,
  validate(candidateResumeFillRequestSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const data = await enqueueCandidateResumeFill(
        req.params.id as string,
        req.user!.userId,
        req.body.requestId as string,
      )
      res.status(202).json({ data })
    } catch (err) {
      if (err instanceof ResumeFillUnavailableError) {
        res.status(503).json({
          error: {
            code: 'SERVICE_UNAVAILABLE',
            message: 'AI form fill is not configured.',
          },
        })
        return
      }
      if (handleHiringError(err, res)) return
      logger.error({ err }, 'queue candidate form fill failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Form fill failed' } })
    }
  },
)

candidateResumeRouter.get('/', requireTeam, async (req: AuthRequest, res: Response) => {
  try {
    const resume = await getCandidateResume(req.params.id as string, viewerOf(req))
    res.setHeader('Content-Type', resume.mimeType)
    res.setHeader('Content-Disposition', contentDispositionHeader('inline', resume.fileName))
    res.setHeader('Content-Length', resume.bytes.byteLength.toString())
    res.setHeader('Cache-Control', 'private, max-age=300')
    res.send(Buffer.from(resume.bytes))
  } catch (err) {
    if (handleHiringError(err, res)) return
    logger.error({ err }, 'fetch candidate resume failed')
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Fetch failed' } })
  }
})

candidateResumeRouter.post(
  '/',
  requireManager,
  upload.single('resume'),
  async (req: AuthRequest, res: Response) => {
    try {
      const file = req.file
      if (!file) {
        res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'No resume file provided' } })
        return
      }
      const { storageKey } = await uploadFile(
        file.buffer,
        file.originalname,
        file.mimetype,
        'resumes',
      )
      res.json({
        data: await setCandidateResume(
          req.params.id as string,
          storageKey,
          file.originalname,
          file.mimetype,
          file.size,
        ),
      })
    } catch (err) {
      if (handleHiringError(err, res)) return
      logger.error({ err }, 'upload candidate resume failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Upload failed' } })
    }
  },
)
