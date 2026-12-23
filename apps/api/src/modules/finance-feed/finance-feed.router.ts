import { Router, type Request, type Response } from 'express'
import { z } from 'zod'
import { validate } from '../../shared/middleware/validate'
import { validatedQuery } from '../_shared/validated-query'
import { requireFinanceToken } from './finance-feed.auth'
import { listFinanceDeliverables } from './finance-feed.service'

const deliverablesQuerySchema = z.object({
  q: z
    .string()
    .trim()
    .optional()
    .transform((value) => value || undefined),
  limit: z.coerce
    .number()
    .catch(50)
    .transform((value) => Math.min(Math.max(value || 50, 1), 100)),
})

export const financeFeedRouter = Router()

financeFeedRouter.use(requireFinanceToken)

financeFeedRouter.get(
  '/deliverables',
  validate(deliverablesQuerySchema, 'query'),
  async (req: Request, res: Response) => {
    const { q, limit } = validatedQuery(req, deliverablesQuerySchema)
    res.json({ data: await listFinanceDeliverables({ search: q, limit }) })
  },
)
