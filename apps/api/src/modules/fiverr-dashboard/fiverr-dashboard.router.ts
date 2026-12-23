import { Router, Response } from 'express'
import { authenticate, AuthRequest } from '../../shared/middleware/auth'
import { clientGate } from '../../shared/middleware/client-gate'
import { requireRole } from '../../shared/middleware/roles'
import { validate } from '../../shared/middleware/validate'
import { notFound } from '../../shared/lib/http-error'
import {
  fiverrDashboardFiltersSchema,
  type FiverrDashboardFiltersInput,
} from './fiverr-dashboard.schema'
import { resolveFilters, scopeFor } from './fiverr-dashboard.helpers'
import { getExecutiveSummary } from './services/executive-summary.service'
import { getDrilldown, isFiverrDrilldownMetric } from './services/drilldown.service'
import { getPipelineAnalysis } from './services/pipeline-analysis.service'
import { getGeographicDistribution } from './services/geographic-distribution.service'
import { getInboxVolume } from './services/inbox-volume.service'
import { getTeamPerformance } from './services/team-performance.service'
import { getRevenueAnalysis } from './services/revenue-analysis.service'
import { getRevenueDrilldown, isRevenueDrilldownMetric } from './services/revenue-drilldown.service'
import {
  getPipelineDrilldown,
  isPipelineDrilldownMetric,
} from './services/pipeline-drilldown.service'

export const fiverrDashboardRouter = Router()
fiverrDashboardRouter.use(authenticate)
fiverrDashboardRouter.use(clientGate({ allow: 'team-only' }))
fiverrDashboardRouter.use(requireRole('OWNER', 'BD', 'BD_MANAGER'))

const filtersQuery = validate(fiverrDashboardFiltersSchema, 'query')

function queryFilters(req: AuthRequest) {
  return req.query as unknown as FiverrDashboardFiltersInput
}

function filtersFor(req: AuthRequest) {
  return resolveFilters(queryFilters(req), scopeFor(req))
}

fiverrDashboardRouter.get(
  '/executive-summary',
  filtersQuery,
  async (req: AuthRequest, res: Response) => {
    res.json({ data: await getExecutiveSummary(filtersFor(req)) })
  },
)

fiverrDashboardRouter.get(
  '/drilldown/:metric',
  filtersQuery,
  async (req: AuthRequest, res: Response) => {
    const metric = req.params.metric as string
    if (!isFiverrDrilldownMetric(metric)) throw notFound(`Unknown drilldown metric: ${metric}`)
    res.json({ data: await getDrilldown(metric, filtersFor(req)) })
  },
)

fiverrDashboardRouter.get(
  '/geographic-distribution',
  filtersQuery,
  async (req: AuthRequest, res: Response) => {
    res.json({ data: await getGeographicDistribution(filtersFor(req)) })
  },
)

fiverrDashboardRouter.get(
  '/inbox-volume',
  filtersQuery,
  async (req: AuthRequest, res: Response) => {
    res.json({ data: await getInboxVolume(filtersFor(req)) })
  },
)

fiverrDashboardRouter.get(
  '/team-performance',
  filtersQuery,
  async (req: AuthRequest, res: Response) => {
    res.json({ data: await getTeamPerformance(filtersFor(req)) })
  },
)

fiverrDashboardRouter.get(
  '/revenue-analysis',
  filtersQuery,
  async (req: AuthRequest, res: Response) => {
    res.json({ data: await getRevenueAnalysis(filtersFor(req)) })
  },
)

fiverrDashboardRouter.get(
  '/revenue-drilldown/:metric',
  filtersQuery,
  async (req: AuthRequest, res: Response) => {
    const metric = req.params.metric as string
    if (!isRevenueDrilldownMetric(metric)) throw notFound(`Unknown revenue metric: ${metric}`)
    res.json({ data: await getRevenueDrilldown(metric, filtersFor(req)) })
  },
)

fiverrDashboardRouter.get(
  '/pipeline-analysis',
  filtersQuery,
  async (req: AuthRequest, res: Response) => {
    const data = await getPipelineAnalysis({
      scopeUserId: scopeFor(req),
      includeExcluded: queryFilters(req).includeExcluded,
      now: Date.now(),
    })
    res.json({ data })
  },
)

fiverrDashboardRouter.get(
  '/pipeline-drilldown/:metric',
  filtersQuery,
  async (req: AuthRequest, res: Response) => {
    const metric = req.params.metric as string
    if (!isPipelineDrilldownMetric(metric)) throw notFound(`Unknown pipeline metric: ${metric}`)
    res.json({ data: await getPipelineDrilldown(metric, filtersFor(req)) })
  },
)
