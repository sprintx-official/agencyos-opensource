import { Router, type Response } from 'express'
import { authenticate, type AuthRequest } from '../../shared/middleware/auth'
import { validate } from '../../shared/middleware/validate'
import { logger } from '../../shared/lib/logger'
import { peopleOverviewRangeSchema, peopleDayDetailSchema } from '@agencyos/validation'
import * as service from './people-overview.service'

export const peopleOverviewRouter = Router()
peopleOverviewRouter.use(authenticate)

// OWNER/HR see everyone (undefined scope). Anyone else must lead at least one
// team, and only ever sees the people in those teams.
async function resolveScope(req: AuthRequest, res: Response): Promise<string[] | undefined | null> {
  const { userId, role } = req.user!
  if (role === 'OWNER' || role === 'HR') return undefined
  const ids = await service.getLeadScopeUserIds(userId)
  if (ids.length === 0) {
    res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Insufficient permissions' } })
    return null
  }
  return ids
}

peopleOverviewRouter.get(
  '/',
  validate(peopleOverviewRangeSchema, 'query'),
  async (req: AuthRequest, res: Response) => {
    try {
      const scope = await resolveScope(req, res)
      if (scope === null) return
      const { from, to } = req.query as unknown as { from: string; to: string }
      res.json({ data: await service.getPeopleOverview(from, to, scope) })
    } catch (err) {
      logger.error({ err }, 'people-overview list failed')
      res
        .status(500)
        .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to load overview' } })
    }
  },
)

peopleOverviewRouter.get(
  '/day',
  validate(peopleDayDetailSchema, 'query'),
  async (req: AuthRequest, res: Response) => {
    try {
      const scope = await resolveScope(req, res)
      if (scope === null) return
      const { userId, date } = req.query as unknown as { userId: string; date: string }
      const detail = await service.getPeopleDayDetail(userId, date, scope)
      if (!detail) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Person not found' } })
        return
      }
      res.json({ data: detail })
    } catch (err) {
      logger.error({ err }, 'people-overview day detail failed')
      res
        .status(500)
        .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to load day detail' } })
    }
  },
)
