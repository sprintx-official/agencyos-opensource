import { Router, Response, NextFunction } from 'express'
import { authenticate, AuthRequest } from '../../shared/middleware/auth'
import { withSignedAvatars } from '../../shared/middleware/sign-avatars'
import { logger } from '../../shared/lib/logger'
import * as service from './team-lead-dashboard.service'
import * as people from './team-lead-dashboard.people.service'
import * as blockers from './team-lead-dashboard.blockers.service'
import * as summary from './team-lead-dashboard.summary.service'
import * as workStatus from '../work-status/work-status.service'
import {
  TeamAccessError,
  type DashboardPeriod,
  type ListStatus,
} from './team-lead-dashboard.service'

export const teamLeadDashboardRouter = Router()

teamLeadDashboardRouter.use(authenticate)

teamLeadDashboardRouter.get('/my-teams', async (req: AuthRequest, res: Response) => {
  try {
    const teams = await service.getMyLeadTeams(req.user!.userId)
    res.json({ data: await withSignedAvatars(teams) })
  } catch (err) {
    logger.error(err)
    res
      .status(500)
      .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch your teams' } })
  }
})

interface Scope {
  teamId: string
  period: DashboardPeriod
  date: Date
  memberId?: string
}

const PERIODS: DashboardPeriod[] = ['day', 'week', 'month']
const LIST_STATUSES: ListStatus[] = ['all', 'active', 'completed']

function parseListStatus(raw: unknown): ListStatus {
  return LIST_STATUSES.includes(raw as ListStatus) ? (raw as ListStatus) : 'active'
}

// Parses + validates the common ?teamId&period&date&memberId query and gates on team access.
// Reads req.query directly (Express 5 makes it read-only, so the `validate` middleware can't reassign it).
async function teamScope(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  const teamId = req.query.teamId as string | undefined
  if (!teamId) {
    res.status(400).json({ error: { code: 'INVALID_PARAMS', message: 'teamId is required' } })
    return
  }
  const period = (req.query.period as string | undefined) ?? 'day'
  if (!PERIODS.includes(period as DashboardPeriod)) {
    res
      .status(400)
      .json({ error: { code: 'INVALID_PARAMS', message: 'period must be day|week|month' } })
    return
  }
  const dateRaw = req.query.date as string | undefined
  const date = dateRaw ? new Date(dateRaw) : new Date()
  if (Number.isNaN(date.getTime())) {
    res.status(400).json({ error: { code: 'INVALID_PARAMS', message: 'date is invalid' } })
    return
  }
  try {
    await service.assertLeadsTeam(req.user!.userId, req.user!.role, teamId)
  } catch (err) {
    if (err instanceof TeamAccessError) {
      res.status(403).json({ error: { code: 'FORBIDDEN', message: err.message } })
      return
    }
    next(err)
    return
  }
  const memberId = req.query.memberId as string | undefined
  res.locals.scope = { teamId, period: period as DashboardPeriod, date, memberId } satisfies Scope
  next()
}

teamLeadDashboardRouter.get('/deliverables', teamScope, async (req: AuthRequest, res: Response) => {
  const { teamId, memberId } = res.locals.scope as Scope
  const status = parseListStatus(req.query.status)
  try {
    const data = await service.getTeamDeliverableList(teamId, status, memberId)
    res.json({ data: await withSignedAvatars(data) })
  } catch (err) {
    logger.error(err)
    res
      .status(500)
      .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch deliverables' } })
  }
})

teamLeadDashboardRouter.get('/projects', teamScope, async (req: AuthRequest, res: Response) => {
  const { teamId, memberId } = res.locals.scope as Scope
  const status = parseListStatus(req.query.status)
  try {
    const data = await service.getTeamProjectsList(teamId, status, memberId)
    res.json({ data })
  } catch (err) {
    logger.error(err)
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch projects' } })
  }
})

teamLeadDashboardRouter.get('/tasks', teamScope, async (req: AuthRequest, res: Response) => {
  const { teamId, period, date, memberId } = res.locals.scope as Scope
  const status = parseListStatus(req.query.status)
  const actor = { userId: req.user!.userId, role: req.user!.role }
  try {
    const data = await service.getTasks(teamId, period, date, actor, memberId, status)
    res.json({ data: await withSignedAvatars(data) })
  } catch (err) {
    logger.error(err)
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch tasks' } })
  }
})

teamLeadDashboardRouter.get('/blockers', teamScope, async (req: AuthRequest, res: Response) => {
  const { teamId, period, date, memberId } = res.locals.scope as Scope
  const status = parseListStatus(req.query.status)
  const actor = { userId: req.user!.userId, role: req.user!.role }
  try {
    const data = await blockers.getTeamBlockers(teamId, period, date, actor, memberId, status)
    res.json({ data: await withSignedAvatars(data) })
  } catch (err) {
    logger.error(err)
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch blockers' } })
  }
})

teamLeadDashboardRouter.get('/summary', teamScope, async (req: AuthRequest, res: Response) => {
  const { teamId, period, date, memberId } = res.locals.scope as Scope
  const actor = { userId: req.user!.userId, role: req.user!.role }
  try {
    const data = await summary.getSummary(teamId, period, date, actor, memberId)
    res.json({ data })
  } catch (err) {
    logger.error(err)
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch summary' } })
  }
})

teamLeadDashboardRouter.get('/capacity', teamScope, async (req: AuthRequest, res: Response) => {
  const { teamId, period, date, memberId } = res.locals.scope as Scope
  const actor = { userId: req.user!.userId, role: req.user!.role }
  try {
    const data = await summary.getCapacity(teamId, period, date, actor, memberId)
    res.json({ data })
  } catch (err) {
    logger.error(err)
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch capacity' } })
  }
})

teamLeadDashboardRouter.get('/hours', teamScope, async (_req: AuthRequest, res: Response) => {
  const { teamId, period, date, memberId } = res.locals.scope as Scope
  try {
    const data = await people.getHours(teamId, period, date, memberId)
    res.json({ data: await withSignedAvatars(data) })
  } catch (err) {
    logger.error(err)
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch hours' } })
  }
})

teamLeadDashboardRouter.get('/attendance', teamScope, async (_req: AuthRequest, res: Response) => {
  const { teamId, period, date, memberId } = res.locals.scope as Scope
  try {
    const data = await people.getAttendance(teamId, period, date, memberId)
    res.json({ data: await withSignedAvatars(data) })
  } catch (err) {
    logger.error(err)
    res
      .status(500)
      .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch attendance' } })
  }
})

teamLeadDashboardRouter.get('/work-status', teamScope, async (_req: AuthRequest, res: Response) => {
  const { teamId, date, memberId } = res.locals.scope as Scope
  try {
    const isoDate = date.toISOString().slice(0, 10)
    const data = await workStatus.listReviewQueue(teamId, isoDate, memberId)
    res.json({ data: await withSignedAvatars(data) })
  } catch (err) {
    logger.error(err)
    res
      .status(500)
      .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch work status' } })
  }
})

teamLeadDashboardRouter.get('/meetings', teamScope, async (_req: AuthRequest, res: Response) => {
  const { teamId, period, date, memberId } = res.locals.scope as Scope
  try {
    const data = await people.getMeetings(teamId, period, date, memberId)
    res.json({ data: await withSignedAvatars(data) })
  } catch (err) {
    logger.error(err)
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch meetings' } })
  }
})
