import { Router, type Response } from 'express'
import { type AuthRequest } from '../../shared/middleware/auth'
import { validate } from '../../shared/middleware/validate'
import { validatedQuery } from '../_shared/validated-query'
import { logger } from '../../shared/lib/logger'
import {
  assignInterviewersSchema,
  cancelInterviewSchema,
  createInterviewSchema,
  generateQuestionsQuerySchema,
  hiringIdParamSchema,
  listInterviewsQuerySchema,
  rescheduleInterviewSchema,
  updateInterviewSchema,
  updateResponseSchema,
} from '@agencyos/validation'
import {
  cancelInterview,
  createInterview,
  getInterview,
  listInterviews,
  rescheduleInterview,
  updateInterview,
} from './hiring-interviews.service'
import { assignInterviewers, getCandidateAssignments } from './hiring-assignments.service'
import {
  deleteAllResponses,
  generateQuestions,
  getCandidateQuestionHistory,
  getInterviewReport,
  listResponses,
  updateResponse,
} from './hiring-interview-questions.service'
import { requireManager, requireTeam, viewerOf, handleHiringError as handle } from './hiring.access'

export const interviewsRouter = Router()

interviewsRouter.get(
  '/interviews',
  requireTeam,
  validate(listInterviewsQuerySchema, 'query'),
  async (req: AuthRequest, res: Response) => {
    try {
      res.json({
        data: await listInterviews(validatedQuery(req, listInterviewsQuerySchema), viewerOf(req)),
      })
    } catch (err) {
      if (handle(err, res)) return
      logger.error({ err }, 'list interviews failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Fetch failed' } })
    }
  },
)

interviewsRouter.get(
  '/interviews/:id',
  requireTeam,
  validate(hiringIdParamSchema, 'params'),
  async (req: AuthRequest, res: Response) => {
    try {
      res.json({ data: await getInterview(req.params.id as string, viewerOf(req)) })
    } catch (err) {
      if (handle(err, res)) return
      logger.error({ err }, 'get interview failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Fetch failed' } })
    }
  },
)

interviewsRouter.post(
  '/interviews',
  requireManager,
  validate(createInterviewSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      res.status(201).json({ data: await createInterview(viewerOf(req), req.body) })
    } catch (err) {
      if (handle(err, res)) return
      logger.error({ err }, 'create interview failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Create failed' } })
    }
  },
)

interviewsRouter.patch(
  '/interviews/:id',
  requireTeam,
  validate(hiringIdParamSchema, 'params'),
  validate(updateInterviewSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      res.json({ data: await updateInterview(req.params.id as string, viewerOf(req), req.body) })
    } catch (err) {
      if (handle(err, res)) return
      logger.error({ err }, 'update interview failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Update failed' } })
    }
  },
)

interviewsRouter.post(
  '/interviews/:id/reschedule',
  requireManager,
  validate(hiringIdParamSchema, 'params'),
  validate(rescheduleInterviewSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      res.json({ data: await rescheduleInterview(req.params.id as string, req.body) })
    } catch (err) {
      if (handle(err, res)) return
      logger.error({ err }, 'reschedule interview failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Update failed' } })
    }
  },
)

interviewsRouter.post(
  '/interviews/:id/cancel',
  requireTeam,
  validate(hiringIdParamSchema, 'params'),
  validate(cancelInterviewSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      res.json({
        data: await cancelInterview(
          req.params.id as string,
          viewerOf(req),
          req.body.reason ?? null,
        ),
      })
    } catch (err) {
      if (handle(err, res)) return
      logger.error({ err }, 'cancel interview failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Update failed' } })
    }
  },
)

interviewsRouter.post(
  '/interviews/:id/questions/generate',
  requireTeam,
  validate(hiringIdParamSchema, 'params'),
  validate(generateQuestionsQuerySchema, 'query'),
  async (req: AuthRequest, res: Response) => {
    try {
      res.status(201).json({
        data: await generateQuestions(
          req.params.id as string,
          viewerOf(req),
          validatedQuery(req, generateQuestionsQuerySchema),
        ),
      })
    } catch (err) {
      if (handle(err, res)) return
      logger.error({ err }, 'generate questions failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Generate failed' } })
    }
  },
)

interviewsRouter.get(
  '/interviews/:id/questions',
  requireTeam,
  validate(hiringIdParamSchema, 'params'),
  async (req: AuthRequest, res: Response) => {
    try {
      res.json({ data: await listResponses(req.params.id as string, viewerOf(req)) })
    } catch (err) {
      if (handle(err, res)) return
      logger.error({ err }, 'list responses failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Fetch failed' } })
    }
  },
)

interviewsRouter.put(
  '/interviews/:id/questions/:responseId',
  requireTeam,
  validate(updateResponseSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      res.json({
        data: await updateResponse(
          req.params.id as string,
          req.params.responseId as string,
          viewerOf(req),
          req.body,
        ),
      })
    } catch (err) {
      if (handle(err, res)) return
      logger.error({ err }, 'update response failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Update failed' } })
    }
  },
)

interviewsRouter.delete(
  '/interviews/:id/questions',
  requireManager,
  validate(hiringIdParamSchema, 'params'),
  async (req: AuthRequest, res: Response) => {
    try {
      await deleteAllResponses(req.params.id as string, viewerOf(req))
      res.json({ data: { ok: true } })
    } catch (err) {
      if (handle(err, res)) return
      logger.error({ err }, 'delete responses failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Delete failed' } })
    }
  },
)

interviewsRouter.get(
  '/interviews/:id/report',
  requireTeam,
  validate(hiringIdParamSchema, 'params'),
  async (req: AuthRequest, res: Response) => {
    try {
      res.json({ data: await getInterviewReport(req.params.id as string, viewerOf(req)) })
    } catch (err) {
      if (handle(err, res)) return
      logger.error({ err }, 'interview report failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Fetch failed' } })
    }
  },
)

interviewsRouter.get(
  '/candidates/:id/assignments',
  requireTeam,
  validate(hiringIdParamSchema, 'params'),
  async (req: AuthRequest, res: Response) => {
    try {
      res.json({ data: await getCandidateAssignments(req.params.id as string, viewerOf(req)) })
    } catch (err) {
      if (handle(err, res)) return
      logger.error({ err }, 'get assignments failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Fetch failed' } })
    }
  },
)

interviewsRouter.put(
  '/candidates/:id/assignments',
  requireManager,
  validate(hiringIdParamSchema, 'params'),
  validate(assignInterviewersSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      res.json({
        data: await assignInterviewers(req.params.id as string, viewerOf(req), req.body),
      })
    } catch (err) {
      if (handle(err, res)) return
      logger.error({ err }, 'assign interviewers failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Update failed' } })
    }
  },
)

interviewsRouter.get(
  '/candidates/:id/question-history',
  requireTeam,
  validate(hiringIdParamSchema, 'params'),
  async (req: AuthRequest, res: Response) => {
    try {
      res.json({ data: await getCandidateQuestionHistory(req.params.id as string, viewerOf(req)) })
    } catch (err) {
      if (handle(err, res)) return
      logger.error({ err }, 'question history failed')
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Fetch failed' } })
    }
  },
)
