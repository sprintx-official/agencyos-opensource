import { Router, type Response } from 'express'
import type { AuthRequest } from '../../shared/middleware/auth'
import { withSignedAvatars } from '../../shared/middleware/sign-avatars'
import { logger } from '../../shared/lib/logger'
import {
  listOpportunityTimeline,
  type OpportunityTimelineFilter,
} from './opportunity-timeline.service'

const FILTERS = new Set<OpportunityTimelineFilter>(['all', 'comments', 'history'])

export const opportunityTimelineRouter = Router({ mergeParams: true })

opportunityTimelineRouter.get('/', async (req: AuthRequest, res: Response) => {
  const filter = (req.query.filter as string | undefined) ?? 'all'
  if (!FILTERS.has(filter as OpportunityTimelineFilter)) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid filter' } })
    return
  }
  const requestedLimit = parseInt(req.query.limit as string) || 10
  const limit = Math.min(50, Math.max(1, requestedLimit))
  try {
    const page = await listOpportunityTimeline(req.params.id as string, {
      filter: filter as OpportunityTimelineFilter,
      limit,
      cursor: req.query.cursor as string | undefined,
      viewerId: req.user!.userId,
      viewerRole: req.user!.role,
    })
    res.json({ data: await withSignedAvatars(page.events), nextCursor: page.nextCursor })
  } catch (error) {
    if (error instanceof Error && error.message === 'Invalid timeline cursor') {
      res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message: 'Invalid timeline cursor' },
      })
      return
    }
    logger.error({ error }, 'Failed to list opportunity timeline')
    res.status(500).json({ error: { code: 'INTERNAL', message: 'Failed to list timeline' } })
  }
})
