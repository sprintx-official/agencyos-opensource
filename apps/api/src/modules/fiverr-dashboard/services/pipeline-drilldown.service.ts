import type { Prisma } from '@prisma/client'
import { prisma } from '../../../shared/lib/prisma'
import { opportunityInclude } from '../../opportunities/opportunities.service'
import { pipelineOpportunityWhere, type ResolvedFilters } from '../fiverr-dashboard.helpers'

type PipelineDrilldownMetric = 'totalPipeline' | 'inProgress' | 'lost'

export function isPipelineDrilldownMetric(value: string): value is PipelineDrilldownMetric {
  return value === 'totalPipeline' || value === 'inProgress' || value === 'lost'
}

const ACTIVE_STATUSES = [
  'INBOX',
  'PURSUING',
  'APPLIED',
  'INTERVIEWING',
  'NEW',
  'IN_PROGRESS',
] as const
const ENGAGED_STATUSES = ['APPLIED', 'INTERVIEWING', 'IN_PROGRESS'] as const

const RECORD_LIMIT = 200

const STATUS_FILTER: Record<PipelineDrilldownMetric, Prisma.OpportunityWhereInput> = {
  totalPipeline: { status: { in: [...ACTIVE_STATUSES] } },
  inProgress: { status: { in: [...ENGAGED_STATUSES] } },
  lost: { status: 'LOST' },
}

export async function getPipelineDrilldown(
  metric: PipelineDrilldownMetric,
  filters: ResolvedFilters,
): Promise<{ rows: unknown[]; total: number }> {
  const rows = await prisma.opportunity.findMany({
    where: {
      ...pipelineOpportunityWhere(filters.scopeUserId, filters.includeExcluded),
      ...STATUS_FILTER[metric],
    },
    include: opportunityInclude,
    orderBy: { budget: 'desc' },
    take: RECORD_LIMIT,
  })
  return { rows, total: rows.length }
}
