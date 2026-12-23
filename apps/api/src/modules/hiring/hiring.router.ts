import { Router, type NextFunction, type Request, type Response } from 'express'
import multer from 'multer'
import { validatedQuery } from '../_shared/validated-query'
import { authenticate, type AuthRequest } from '../../shared/middleware/auth'
import { validate } from '../../shared/middleware/validate'
import { logger } from '../../shared/lib/logger'
import {
  candidateStatusUpdateSchema,
  createCandidateSchema,
  createJobOpeningSchema,
  createPositionSchema,
  createQuestionSchema,
  hiringIdParamSchema,
  interviewerRemarksSchema,
  listCandidatesQuerySchema,
  listJobOpeningsQuerySchema,
  listPositionsQuerySchema,
  listQuestionsQuerySchema,
  updateCandidateSchema,
  updateJobOpeningSchema,
  updatePositionSchema,
  updateQuestionSchema,
} from '@agencyos/validation'
import * as svc from './hiring.service'
import {
  getCandidateForViewer,
  listCandidatesForViewer,
  updateInterviewerRemarks,
} from './hiring-interviews.service'
import { interviewsRouter } from './hiring-interviews.router'
import { requireManager, requireTeam, viewerOf, handleHiringError } from './hiring.access'
import { careersEmailRouter } from './careers-email.router'
import { candidateResumeRouter } from './hiring-resume.router'

// per-route gates (default-deny): managers do everything, assignees get scoped reads
export const hiringRouter = Router()
hiringRouter.use(authenticate)
hiringRouter.use('/careers-email', careersEmailRouter)

hiringRouter.get(
  '/positions',
  requireTeam,
  validate(listPositionsQuerySchema, 'query'),
  async (req: AuthRequest, res: Response) => {
    try {
      res.json({ data: await svc.listPositions(validatedQuery(req, listPositionsQuerySchema)) })
    } catch (err) {
      if (handleHiringError(err, res)) return
      logger.error({ err }, 'list positions failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Fetch failed' } })
    }
  },
)

hiringRouter.post(
  '/positions',
  requireManager,
  validate(createPositionSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      res.status(201).json({ data: await svc.createPosition(req.user!.userId, req.body) })
    } catch (err) {
      if (handleHiringError(err, res)) return
      logger.error({ err }, 'create position failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Create failed' } })
    }
  },
)

hiringRouter.patch(
  '/positions/:id',
  requireManager,
  validate(hiringIdParamSchema, 'params'),
  validate(updatePositionSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      res.json({ data: await svc.updatePosition(req.params.id as string, req.body) })
    } catch (err) {
      if (handleHiringError(err, res)) return
      logger.error({ err }, 'update position failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Update failed' } })
    }
  },
)

hiringRouter.delete(
  '/positions/:id',
  requireManager,
  validate(hiringIdParamSchema, 'params'),
  async (req: AuthRequest, res: Response) => {
    try {
      res.json({ data: await svc.deletePosition(req.params.id as string) })
    } catch (err) {
      if (handleHiringError(err, res)) return
      logger.error({ err }, 'delete position failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Delete failed' } })
    }
  },
)

hiringRouter.get(
  '/job-openings',
  requireManager,
  validate(listJobOpeningsQuerySchema, 'query'),
  async (req: AuthRequest, res: Response) => {
    try {
      res.json({ data: await svc.listJobOpenings(validatedQuery(req, listJobOpeningsQuerySchema)) })
    } catch (err) {
      if (handleHiringError(err, res)) return
      logger.error({ err }, 'list job openings failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Fetch failed' } })
    }
  },
)

hiringRouter.get(
  '/job-openings/:id',
  requireManager,
  validate(hiringIdParamSchema, 'params'),
  async (req: AuthRequest, res: Response) => {
    try {
      res.json({ data: await svc.getJobOpening(req.params.id as string) })
    } catch (err) {
      if (handleHiringError(err, res)) return
      logger.error({ err }, 'get job opening failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Fetch failed' } })
    }
  },
)

hiringRouter.post(
  '/job-openings',
  requireManager,
  validate(createJobOpeningSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      res.status(201).json({ data: await svc.createJobOpening(req.user!.userId, req.body) })
    } catch (err) {
      if (handleHiringError(err, res)) return
      logger.error({ err }, 'create job opening failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Create failed' } })
    }
  },
)

hiringRouter.patch(
  '/job-openings/:id',
  requireManager,
  validate(hiringIdParamSchema, 'params'),
  validate(updateJobOpeningSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      res.json({ data: await svc.updateJobOpening(req.params.id as string, req.body) })
    } catch (err) {
      if (handleHiringError(err, res)) return
      logger.error({ err }, 'update job opening failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Update failed' } })
    }
  },
)

hiringRouter.delete(
  '/job-openings/:id',
  requireManager,
  validate(hiringIdParamSchema, 'params'),
  async (req: AuthRequest, res: Response) => {
    try {
      res.json({ data: await svc.deleteJobOpening(req.params.id as string) })
    } catch (err) {
      if (handleHiringError(err, res)) return
      logger.error({ err }, 'delete job opening failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Delete failed' } })
    }
  },
)

hiringRouter.get(
  '/candidates',
  requireTeam,
  validate(listCandidatesQuerySchema, 'query'),
  async (req: AuthRequest, res: Response) => {
    try {
      res.json({
        data: await listCandidatesForViewer(
          validatedQuery(req, listCandidatesQuerySchema),
          viewerOf(req),
        ),
      })
    } catch (err) {
      if (handleHiringError(err, res)) return
      logger.error({ err }, 'list candidates failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Fetch failed' } })
    }
  },
)

hiringRouter.get(
  '/candidates/:id',
  requireTeam,
  validate(hiringIdParamSchema, 'params'),
  async (req: AuthRequest, res: Response) => {
    try {
      res.json({ data: await getCandidateForViewer(req.params.id as string, viewerOf(req)) })
    } catch (err) {
      if (handleHiringError(err, res)) return
      logger.error({ err }, 'get candidate failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Fetch failed' } })
    }
  },
)

hiringRouter.post(
  '/candidates',
  requireManager,
  validate(createCandidateSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      res.status(201).json({ data: await svc.createCandidate(req.user!.userId, req.body) })
    } catch (err) {
      if (handleHiringError(err, res)) return
      logger.error({ err }, 'create candidate failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Create failed' } })
    }
  },
)

hiringRouter.patch(
  '/candidates/:id',
  requireManager,
  validate(hiringIdParamSchema, 'params'),
  validate(updateCandidateSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      res.json({ data: await svc.updateCandidate(req.params.id as string, req.body) })
    } catch (err) {
      if (handleHiringError(err, res)) return
      logger.error({ err }, 'update candidate failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Update failed' } })
    }
  },
)

hiringRouter.patch(
  '/candidates/:id/interviewer-remarks',
  requireTeam,
  validate(hiringIdParamSchema, 'params'),
  validate(interviewerRemarksSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const remarks = req.body.interviewerRemarks ?? null
      res.json({
        data: await updateInterviewerRemarks(req.params.id as string, viewerOf(req), remarks),
      })
    } catch (err) {
      if (handleHiringError(err, res)) return
      logger.error({ err }, 'update interviewer remarks failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Update failed' } })
    }
  },
)

hiringRouter.patch(
  '/candidates/:id/status',
  requireManager,
  validate(hiringIdParamSchema, 'params'),
  validate(candidateStatusUpdateSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      res.json({ data: await svc.updateCandidateStatus(req.params.id as string, req.body.status) })
    } catch (err) {
      if (handleHiringError(err, res)) return
      logger.error({ err }, 'update candidate status failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Update failed' } })
    }
  },
)

hiringRouter.use('/candidates/:id/resume', candidateResumeRouter)

hiringRouter.delete(
  '/candidates/:id',
  requireManager,
  validate(hiringIdParamSchema, 'params'),
  async (req: AuthRequest, res: Response) => {
    try {
      res.json({ data: await svc.deleteCandidate(req.params.id as string) })
    } catch (err) {
      if (handleHiringError(err, res)) return
      logger.error({ err }, 'delete candidate failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Delete failed' } })
    }
  },
)

hiringRouter.get(
  '/questions',
  requireManager,
  validate(listQuestionsQuerySchema, 'query'),
  async (req: AuthRequest, res: Response) => {
    try {
      res.json({ data: await svc.listQuestions(validatedQuery(req, listQuestionsQuerySchema)) })
    } catch (err) {
      if (handleHiringError(err, res)) return
      logger.error({ err }, 'list questions failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Fetch failed' } })
    }
  },
)

hiringRouter.post(
  '/questions',
  requireManager,
  validate(createQuestionSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      res.status(201).json({ data: await svc.createQuestion(req.user!.userId, req.body) })
    } catch (err) {
      if (handleHiringError(err, res)) return
      logger.error({ err }, 'create question failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Create failed' } })
    }
  },
)

hiringRouter.patch(
  '/questions/:id',
  requireManager,
  validate(hiringIdParamSchema, 'params'),
  validate(updateQuestionSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      res.json({ data: await svc.updateQuestion(req.params.id as string, req.body) })
    } catch (err) {
      if (handleHiringError(err, res)) return
      logger.error({ err }, 'update question failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Update failed' } })
    }
  },
)

hiringRouter.delete(
  '/questions/:id',
  requireManager,
  validate(hiringIdParamSchema, 'params'),
  async (req: AuthRequest, res: Response) => {
    try {
      res.json({ data: await svc.deleteQuestion(req.params.id as string) })
    } catch (err) {
      if (handleHiringError(err, res)) return
      logger.error({ err }, 'delete question failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Delete failed' } })
    }
  },
)

hiringRouter.use(interviewsRouter)

hiringRouter.use((err: Error, _req: Request, res: Response, next: NextFunction) => {
  if (err instanceof multer.MulterError) {
    const message = err.code === 'LIMIT_FILE_SIZE' ? 'Resume exceeds the size limit' : err.message
    res.status(400).json({ error: { code: 'UPLOAD_ERROR', message } })
    return
  }
  next(err)
})
