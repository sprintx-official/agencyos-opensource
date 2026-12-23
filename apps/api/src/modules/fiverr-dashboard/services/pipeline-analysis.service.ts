import type { Prisma } from '@prisma/client'
import { prisma } from '../../../shared/lib/prisma'
import { bucketDealSizes } from '../../../shared/lib/deal-size-buckets'
import { pipelineOpportunityWhere } from '../fiverr-dashboard.helpers'

const ACTIVE_STATUSES = [
  'INBOX',
  'PURSUING',
  'APPLIED',
  'INTERVIEWING',
  'NEW',
  'IN_PROGRESS',
] as const
const ENGAGED_STATUSES = ['APPLIED', 'INTERVIEWING', 'IN_PROGRESS'] as const

const STAGE_LABELS: Record<string, string> = {
  INBOX: 'Inbox',
  PURSUING: 'Pursuing',
  NEW: 'New',
  APPLIED: 'Applied',
  INTERVIEWING: 'Interviewing',
  IN_PROGRESS: 'In Progress',
}

const DAY_MS = 24 * 60 * 60 * 1000

interface PipelineStage {
  status: string
  label: string
  count: number
  value: number
}

interface PipelineAnalysis {
  totalPipelineValue: number
  activeCount: number
  inProgressValue: number
  lostValue: number
  dealSize: { buckets: Array<{ key: string; label: string; count: number }>; dealsTracked: number }
  byStage: PipelineStage[]
  winRate: {
    byCount: number
    byValue: number
    wonCount: number
    lostCount: number
    wonValue: number
    lostValue: number
  }
  avgDealSize: number
  avgAgeDays: number
  topOpenDeals: Array<{
    id: string
    title: string
    budget: number
    status: string
    accountName: string | null
  }>
}

interface Options {
  scopeUserId: string | null
  includeExcluded: boolean
  now: number
}

function ratePercent(num: number, denom: number): number {
  if (denom <= 0) return 0
  return Math.round((num / denom) * 1000) / 10
}

export async function getPipelineAnalysis(opts: Options): Promise<PipelineAnalysis> {
  const base = pipelineOpportunityWhere(opts.scopeUserId, opts.includeExcluded)
  const activeWhere: Prisma.OpportunityWhereInput = {
    ...base,
    status: { in: [...ACTIVE_STATUSES] },
  }

  const [activeOpps, stageGroups, wonAgg, lostAgg, engagedAgg, topOpenDeals] = await Promise.all([
    prisma.opportunity.findMany({
      where: activeWhere,
      select: { budget: true, status: true, postedAt: true, createdAt: true },
    }),
    prisma.opportunity.groupBy({
      by: ['status'],
      where: activeWhere,
      _count: { _all: true },
      _sum: { budget: true },
    }),
    prisma.opportunity.aggregate({
      where: { ...base, status: 'WON' },
      _count: { _all: true },
      _sum: { budget: true },
    }),
    prisma.opportunity.aggregate({
      where: { ...base, status: 'LOST' },
      _count: { _all: true },
      _sum: { budget: true },
    }),
    prisma.opportunity.aggregate({
      where: { ...base, status: { in: [...ENGAGED_STATUSES] } },
      _sum: { budget: true },
    }),
    prisma.opportunity.findMany({
      where: { ...activeWhere, budget: { not: null } },
      orderBy: { budget: 'desc' },
      take: 8,
      select: {
        id: true,
        title: true,
        budget: true,
        status: true,
        account: { select: { name: true } },
      },
    }),
  ])

  let totalPipelineValue = 0
  let budgetSum = 0
  let budgetCount = 0
  let ageSum = 0
  const validBudgets: number[] = []

  for (const o of activeOpps) {
    const value = o.budget == null ? null : Number(o.budget)
    if (value != null && isFinite(value)) {
      totalPipelineValue += value
      budgetSum += value
      budgetCount++
      validBudgets.push(value)
    }
    const entered = (o.postedAt ?? o.createdAt).getTime()
    ageSum += Math.max(0, opts.now - entered)
  }

  const histogram = bucketDealSizes(validBudgets)

  type StageGroup = { status: string; _count: { _all: number }; _sum: { budget: unknown } }
  const byStage: PipelineStage[] = (stageGroups as StageGroup[])
    .map((g) => ({
      status: g.status,
      label: STAGE_LABELS[g.status] ?? g.status,
      count: g._count._all,
      value: Number(g._sum.budget ?? 0),
    }))
    .filter((s) => s.count > 0)
    .sort((a, b) => b.value - a.value)

  const wonCount = wonAgg._count._all
  const lostCount = lostAgg._count._all
  const wonValue = Number(wonAgg._sum.budget ?? 0)
  const lostValue = Number(lostAgg._sum.budget ?? 0)

  return {
    totalPipelineValue,
    activeCount: activeOpps.length,
    inProgressValue: Number(engagedAgg._sum.budget ?? 0),
    lostValue,
    dealSize: { buckets: histogram, dealsTracked: budgetCount },
    byStage,
    winRate: {
      byCount: ratePercent(wonCount, wonCount + lostCount),
      byValue: ratePercent(wonValue, wonValue + lostValue),
      wonCount,
      lostCount,
      wonValue,
      lostValue,
    },
    avgDealSize: budgetCount > 0 ? Math.round(budgetSum / budgetCount) : 0,
    avgAgeDays: activeOpps.length > 0 ? Math.round(ageSum / activeOpps.length / DAY_MS) : 0,
    topOpenDeals: (
      topOpenDeals as Array<{
        id: string
        title: string
        budget: unknown
        status: string
        account: { name: string } | null
      }>
    ).map((o) => ({
      id: o.id,
      title: o.title,
      budget: Number(o.budget ?? 0),
      status: o.status,
      accountName: o.account?.name ?? null,
    })),
  }
}
