import { Router } from 'express'
import { z } from 'zod'
import { BD_ROLES } from '@agencyos/types'
import type { AuthRequest } from '../../shared/middleware/auth'
import { requireRole } from '../../shared/middleware/roles'
import { validate } from '../../shared/middleware/validate'
import { HttpError, notFound } from '../../shared/lib/http-error'
import { logger } from '../../shared/lib/logger'
import { listConversationReviews, requireReviewAccess } from './import.bulk-review-service'
import {
  enqueueImportParse,
  ImportParseUnavailableError,
  ImportReviewAlreadyQueuedError,
} from './import.parse.service'
import { getImportReviewJob } from './import.parse.queue'
import {
  conversationIdParamSchema,
  reviewCursorQuerySchema,
  reviewJobParamSchema,
} from './import.router-schemas'

export const importBulkReviewRouter = Router()
const path = '/conversations/:conversationId/agent-review'

importBulkReviewRouter.use(
  path,
  requireRole('OWNER', ...BD_ROLES),
  validate(conversationIdParamSchema.loose(), 'params'),
  async (req: AuthRequest, res, next) => {
    res.setHeader('Cache-Control', 'no-store')
    try {
      await requireReviewAccess(req.params.conversationId as string, req.user!.userId)
    } catch (err) {
      if (err instanceof Error && /^(Reviewer|Conversation) unavailable$/.test(err.message)) {
        throw notFound('Conversation unavailable')
      }
      logger.error({ err }, 'Could not authorize commercial review')
      throw new HttpError(500, 'INTERNAL_ERROR', 'Could not load review')
    }
    res.locals.reviewConversationId = req.params.conversationId
    next()
  },
)

importBulkReviewRouter.get(path, validate(reviewCursorQuerySchema, 'query'), async (req, res) => {
  const { cursor } = req.query as unknown as z.infer<typeof reviewCursorQuerySchema>
  res.json({ data: await listConversationReviews(res.locals.reviewConversationId, cursor) })
})

importBulkReviewRouter.post(path, async (req: AuthRequest, res) => {
  try {
    const job = await enqueueImportParse({
      kind: 'review',
      conversationId: res.locals.reviewConversationId,
      requestedById: req.user!.userId,
      before: new Date().toISOString(),
    })
    res.status(202).json({ data: job })
  } catch (err) {
    if (err instanceof ImportReviewAlreadyQueuedError) {
      throw new HttpError(409, 'CONFLICT', err.message)
    }
    if (err instanceof ImportParseUnavailableError) {
      throw new HttpError(503, 'SERVICE_UNAVAILABLE', err.message)
    }
    logger.error({ err }, 'Could not queue commercial review')
    throw new HttpError(
      500,
      'INTERNAL_ERROR',
      'Could not start scan. A scan may already be queued; try again shortly.',
    )
  }
})

const resultSchema = z.object({
  suggested: z.number().int().min(0),
  failed: z.number().int().min(0),
  skipped: z.number().int().min(0),
})
importBulkReviewRouter.get(
  `${path}/jobs/:jobId`,
  validate(reviewJobParamSchema.loose(), 'params'),
  async (req, res) => {
    const jobId = req.params.jobId as string
    const job = await getImportReviewJob(jobId)
    if (
      !job ||
      job.data.kind !== 'review' ||
      job.data.conversationId !== res.locals.reviewConversationId
    ) {
      throw notFound('Review job not found')
    }
    if (job.state === 'created' || job.state === 'retry')
      res.json({ data: { jobId, status: 'PENDING' } })
    else if (job.state === 'active') res.json({ data: { jobId, status: 'PROCESSING' } })
    else if (job.state === 'completed' && resultSchema.safeParse(job.output).success) {
      res.json({ data: { jobId, status: 'COMPLETED', result: resultSchema.parse(job.output) } })
    } else
      res.json({
        data: {
          jobId,
          status: 'FAILED',
          errorMessage: 'Scan interrupted. Saved suggestions remain available; retry to continue.',
        },
      })
  },
)
