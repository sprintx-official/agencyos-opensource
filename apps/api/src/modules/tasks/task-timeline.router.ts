import { Router, type Response } from 'express'
import type { AuthRequest } from '../../shared/middleware/auth'
import { withSignedAvatars } from '../../shared/middleware/sign-avatars'
import { logger } from '../../shared/lib/logger'
import { listTaskTimeline, type TaskTimelineFilter } from './task-timeline.service'

const FILTERS = new Set<TaskTimelineFilter>(['all', 'comments', 'history'])

export const taskTimelineRouter = Router({ mergeParams: true })

taskTimelineRouter.get('/', async (req: AuthRequest, res: Response) => {
  const filter = (req.query.filter as string | undefined) ?? 'all'
  if (!FILTERS.has(filter as TaskTimelineFilter)) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid filter' } })
    return
  }

  const requestedLimit = parseInt(req.query.limit as string) || 10
  const limit = Math.min(50, Math.max(1, requestedLimit))

  try {
    const page = await listTaskTimeline(req.params.id as string, {
      filter: filter as TaskTimelineFilter,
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
    logger.error(error, 'Failed to list task timeline')
    res.status(500).json({ error: { code: 'INTERNAL', message: 'Failed to list timeline' } })
  }
})
