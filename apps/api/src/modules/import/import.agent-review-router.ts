import { Router } from 'express'
import { z } from 'zod'
import { BD_ROLES } from '@agencyos/types'
import { agentReviewInputSchema } from '@agencyos/validation'
import { requireRole } from '../../shared/middleware/roles'
import { validate } from '../../shared/middleware/validate'
import type { AuthRequest } from '../../shared/middleware/auth'
import {
  getAgentReviewView,
  loadReviewMessage,
  saveAgentReview,
} from './import.agent-review.service'

export const importAgentReviewRouter = Router()

const paramsSchema = z.object({ id: z.string().uuid() })
const updateSchema = agentReviewInputSchema.and(
  z.object({ contentDigest: z.string().regex(/^[a-f0-9]{32}$/) }),
)

importAgentReviewRouter
  .route('/messages/:id/agent-review')
  .all(requireRole('OWNER', ...BD_ROLES))
  .all(validate(paramsSchema, 'params'))
  .all(async (req: AuthRequest, res, next) => {
    res.locals.reviewMessage = await loadReviewMessage(req.params.id as string, req.user!)
    next()
  })
  .get((_req, res) => {
    res.json({ data: getAgentReviewView(res.locals.reviewMessage) })
  })
  .patch(validate(updateSchema), async (req: AuthRequest, res) => {
    const review = await saveAgentReview(res.locals.reviewMessage, req.body, req.user!.userId)
    res.json({ data: { review } })
  })
