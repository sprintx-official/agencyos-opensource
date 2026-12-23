import type { Prisma } from '@prisma/client'
import { prisma } from '../../../shared/lib/prisma'
import { ACCOUNT_LIST_INCLUDE, serializeAccountRows } from '../../accounts/accounts.service'
import { opportunityInclude } from '../../opportunities/opportunities.service'
import {
  cohortOpportunityWhere,
  convertedWhere,
  fiverrCohortWhere,
  inProgressWhere,
  lostWhere,
  type ResolvedFilters,
} from '../fiverr-dashboard.helpers'

type FiverrDrilldownMetric =
  | 'totalLeads'
  | 'conversion'
  | 'inProgress'
  | 'lost'
  | 'pipelineValue'
  | 'avgDealSize'

export type DrilldownResult =
  | { kind: 'accounts'; rows: unknown[]; total: number }
  | { kind: 'opportunities'; rows: unknown[]; total: number }

const RECORD_LIMIT = 200

const ACCOUNT_METRICS: Record<
  Exclude<FiverrDrilldownMetric, 'pipelineValue' | 'avgDealSize'>,
  (filters: ResolvedFilters) => Prisma.AccountWhereInput
> = {
  totalLeads: (f) => fiverrCohortWhere(f),
  conversion: (f) => convertedWhere(f),
  inProgress: (f) => inProgressWhere(f),
  lost: (f) => lostWhere(f),
}

const OPPORTUNITY_METRICS = new Set<FiverrDrilldownMetric>(['pipelineValue', 'avgDealSize'])

export function isFiverrDrilldownMetric(value: string): value is FiverrDrilldownMetric {
  return (
    Object.hasOwn(ACCOUNT_METRICS, value) || OPPORTUNITY_METRICS.has(value as FiverrDrilldownMetric)
  )
}

export async function getDrilldown(
  metric: FiverrDrilldownMetric,
  filters: ResolvedFilters,
): Promise<DrilldownResult> {
  if (OPPORTUNITY_METRICS.has(metric)) {
    const rows = await prisma.opportunity.findMany({
      where: cohortOpportunityWhere(filters),
      include: opportunityInclude,
      orderBy: { budget: 'desc' },
      take: RECORD_LIMIT,
    })
    return { kind: 'opportunities', rows, total: rows.length }
  }

  const where = ACCOUNT_METRICS[metric as keyof typeof ACCOUNT_METRICS](filters)
  const rows = await prisma.account.findMany({
    where,
    include: ACCOUNT_LIST_INCLUDE,
    orderBy: { contactedAt: 'desc' },
    take: RECORD_LIMIT,
  })
  const accounts = await serializeAccountRows(rows)
  return { kind: 'accounts', rows: accounts, total: accounts.length }
}
