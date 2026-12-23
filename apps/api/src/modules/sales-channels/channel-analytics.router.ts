import { Router, Response } from 'express'
import {
  channelAnalyticsEntriesQuerySchema,
  channelAnalyticsQuerySchema,
  updateChannelAnalyticsSchema,
} from '@agencyos/validation'
import { validate } from '../../shared/middleware/validate'
import type { AuthRequest } from '../../shared/middleware/auth'
import {
  getAnalyticsSummary,
  listAnalytics,
  listAnalyticsEntries,
  updateAnalyticsEntry,
} from './channel-analytics.service'

export const channelAnalyticsRouter = Router({ mergeParams: true })

type DateRangeQuery = { startDate?: string; endDate?: string }

channelAnalyticsRouter.get(
  '/entries',
  validate(channelAnalyticsEntriesQuerySchema, 'query'),
  async (req: AuthRequest, res: Response) => {
    const query = req.query as unknown as DateRangeQuery & { page: number; limit: number }
    const { analytics, pagination } = await listAnalyticsEntries(req.params.id as string, query)
    res.json({ data: analytics, pagination })
  },
)

channelAnalyticsRouter.patch(
  '/:analyticsId',
  validate(updateChannelAnalyticsSchema),
  async (req: AuthRequest, res: Response) => {
    const analytics = await updateAnalyticsEntry(
      req.params.id as string,
      req.params.analyticsId as string,
      req.body,
    )
    res.json({ data: analytics })
  },
)

channelAnalyticsRouter.get(
  '/',
  validate(channelAnalyticsQuerySchema, 'query'),
  async (req: AuthRequest, res: Response) => {
    const { startDate, endDate } = req.query as DateRangeQuery
    res.json({ data: await listAnalytics(req.params.id as string, startDate, endDate) })
  },
)

channelAnalyticsRouter.get(
  '/summary',
  validate(channelAnalyticsQuerySchema, 'query'),
  async (req: AuthRequest, res: Response) => {
    const { startDate, endDate } = req.query as DateRangeQuery
    res.json({ data: await getAnalyticsSummary(req.params.id as string, startDate, endDate) })
  },
)
