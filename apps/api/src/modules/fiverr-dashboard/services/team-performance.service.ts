import { prisma } from '../../../shared/lib/prisma'
import {
  IN_PROGRESS_STATUSES,
  fiverrCohortWhere,
  pipelineOpportunityWhere,
  rangeBounds,
  type ResolvedFilters,
} from '../fiverr-dashboard.helpers'

type TeamColorKey = 'green' | 'slate' | 'purple' | 'red' | 'amber' | 'blue'

interface TeamMemberStats {
  id: string
  name: string
  initials: string
  avatarUrl: string | null
  leads: number
  won: number
  lost: number
  inProgress: number
  conversion: number
  pipelineValue: number
  color: TeamColorKey
}

export interface TeamPerformance {
  members: TeamMemberStats[]
  totalLeads: number
}

const COLOR_CYCLE: TeamColorKey[] = ['green', 'slate', 'purple', 'red', 'amber', 'blue']
const IN_PROGRESS = new Set<string>(IN_PROGRESS_STATUSES)

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase()
  return (parts[0]![0]! + parts[parts.length - 1]![0]!).toUpperCase()
}

function ratePercent(num: number, denom: number): number {
  if (denom <= 0) return 0
  return Math.round((num / denom) * 1000) / 10
}

export async function getTeamPerformance(filters: ResolvedFilters): Promise<TeamPerformance> {
  const { from, to } = rangeBounds(filters, 'current')

  const accounts = await prisma.account.findMany({
    where: { ...fiverrCohortWhere(filters), primaryOwnerId: { not: null } },
    select: {
      primaryOwnerId: true,
      status: true,
      primaryOwner: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } },
      projects: {
        where: { deletedAt: null },
        select: {
          deliverables: {
            where: { deletedAt: null, bookingMonth: { gte: from, lte: to } },
            select: { id: true },
            take: 1,
          },
        },
      },
    },
  })

  const pipelineRows = await prisma.opportunity.groupBy({
    by: ['accountId'],
    where: {
      ...pipelineOpportunityWhere(filters.scopeUserId, filters.includeExcluded),
      budget: { not: null },
    },
    _sum: { budget: true },
  })

  interface Agg {
    id: string
    name: string
    avatarUrl: string | null
    leads: number
    won: number
    lost: number
    inProgress: number
    pipelineValue: number
  }
  const byOwner = new Map<string, Agg>()

  for (const a of accounts) {
    const owner = a.primaryOwner
    if (!a.primaryOwnerId || !owner) continue
    let agg = byOwner.get(a.primaryOwnerId)
    if (!agg) {
      agg = {
        id: owner.id,
        name: `${owner.firstName} ${owner.lastName}`.trim(),
        avatarUrl: owner.avatarUrl,
        leads: 0,
        won: 0,
        lost: 0,
        inProgress: 0,
        pipelineValue: 0,
      }
      byOwner.set(a.primaryOwnerId, agg)
    }
    agg.leads += 1
    if (a.status === 'LOST') agg.lost += 1
    if (IN_PROGRESS.has(a.status)) agg.inProgress += 1
    const hasBooked = a.projects.some((p: { deliverables: unknown[] }) => p.deliverables.length > 0)
    if (hasBooked) agg.won += 1
  }

  type PipelineRow = { accountId: string | null; _sum: { budget: unknown } }
  const oppAccountIds = (pipelineRows as PipelineRow[])
    .map((r) => r.accountId)
    .filter((id): id is string => id != null)
  if (oppAccountIds.length > 0) {
    const owners = await prisma.account.findMany({
      where: { id: { in: oppAccountIds } },
      select: { id: true, primaryOwnerId: true },
    })
    const ownerById = new Map<string, string | null>(
      owners.map((o: { id: string; primaryOwnerId: string | null }) => [o.id, o.primaryOwnerId]),
    )
    for (const r of pipelineRows as PipelineRow[]) {
      if (!r.accountId) continue
      const ownerId = ownerById.get(r.accountId)
      if (ownerId == null) continue
      const agg = byOwner.get(ownerId)
      if (agg) agg.pipelineValue += Number(r._sum.budget ?? 0)
    }
  }

  const members: TeamMemberStats[] = Array.from(byOwner.values())
    .sort((a, b) => b.leads - a.leads)
    .map((agg, i) => ({
      id: agg.id,
      name: agg.name,
      initials: initialsOf(agg.name),
      avatarUrl: agg.avatarUrl,
      leads: agg.leads,
      won: agg.won,
      lost: agg.lost,
      inProgress: agg.inProgress,
      conversion: ratePercent(agg.won, agg.leads),
      pipelineValue: agg.pipelineValue,
      color: COLOR_CYCLE[i % COLOR_CYCLE.length]!,
    }))

  const totalLeads = members.reduce((sum, m) => sum + m.leads, 0)
  return { members, totalLeads }
}
