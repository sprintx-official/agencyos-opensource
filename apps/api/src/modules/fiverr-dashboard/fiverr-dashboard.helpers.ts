import type { Prisma } from '@prisma/client'
import type { AuthRequest } from '../../shared/middleware/auth'
import type { FiverrDashboardFiltersInput } from './fiverr-dashboard.schema'

export interface ResolvedFilters {
  from: Date
  to: Date
  channelIds: string[]
  includeExcluded: boolean
  rangeDays: number
  prevFrom: Date
  prevTo: Date
  scopeUserId: string | null
}

const DAY_MS = 24 * 60 * 60 * 1000

export function scopeFor(req: AuthRequest): string | null {
  return req.user?.role === 'BD' ? (req.user.userId ?? null) : null
}

function startOfDay(d: Date): Date {
  const next = new Date(d)
  next.setUTCHours(0, 0, 0, 0)
  return next
}

function endOfDay(d: Date): Date {
  const next = new Date(d)
  next.setUTCHours(23, 59, 59, 999)
  return next
}

function defaultThisMonth(): { from: Date; to: Date } {
  const now = new Date()
  return {
    from: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)),
    to: endOfDay(now),
  }
}

export function resolveFilters(
  input: FiverrDashboardFiltersInput,
  scopeUserId: string | null = null,
): ResolvedFilters {
  const fallback = defaultThisMonth()
  const from = input.from ? startOfDay(new Date(input.from)) : fallback.from
  const to = input.to ? endOfDay(new Date(input.to)) : fallback.to

  const rangeMs = Math.max(DAY_MS, to.getTime() - from.getTime())
  const rangeDays = Math.max(1, Math.round(rangeMs / DAY_MS))

  const prevTo = endOfDay(new Date(from.getTime() - DAY_MS))
  const prevFrom = startOfDay(new Date(prevTo.getTime() - rangeMs))

  return {
    from,
    to,
    channelIds: input.channelIds,
    includeExcluded: input.includeExcluded ?? false,
    rangeDays,
    prevFrom,
    prevTo,
    scopeUserId,
  }
}

export function rangeBounds(
  filters: ResolvedFilters,
  range: 'current' | 'previous',
): { from: Date; to: Date } {
  return range === 'current'
    ? { from: filters.from, to: filters.to }
    : { from: filters.prevFrom, to: filters.prevTo }
}

export const IN_PROGRESS_STATUSES = ['PROSPECT', 'INQUIRY', 'CONTACTED', 'ENGAGED'] as const

export function fiverrInboundAccountBaseWhere(
  filters: Pick<ResolvedFilters, 'includeExcluded' | 'scopeUserId'>,
): Prisma.AccountWhereInput {
  const where: Prisma.AccountWhereInput = {
    deletedAt: null,
    direction: 'INBOUND',
    platforms: { hasSome: ['FIVERR'] },
  }

  if (!filters.includeExcluded) {
    where.excludedFromStats = false
  }
  if (filters.scopeUserId) {
    where.OR = [
      { createdById: filters.scopeUserId },
      { assignments: { some: { userId: filters.scopeUserId } } },
    ]
  }

  return where
}

export function fiverrCohortWhere(
  filters: ResolvedFilters,
  range: 'current' | 'previous' = 'current',
): Prisma.AccountWhereInput {
  const { from, to } = rangeBounds(filters, range)

  const where: Prisma.AccountWhereInput = {
    ...fiverrInboundAccountBaseWhere(filters),
    contactedAt: { gte: from, lte: to },
  }

  if (filters.channelIds.length > 0) {
    where.salesChannelId = { in: filters.channelIds }
  }

  return where
}

export function convertedWhere(
  filters: ResolvedFilters,
  range: 'current' | 'previous' = 'current',
): Prisma.AccountWhereInput {
  const { from, to } = rangeBounds(filters, range)
  return {
    ...fiverrCohortWhere(filters, range),
    projects: {
      some: {
        deliverables: { some: { deletedAt: null, bookingMonth: { gte: from, lte: to } } },
      },
    },
  }
}

export function inProgressWhere(
  filters: ResolvedFilters,
  range: 'current' | 'previous' = 'current',
): Prisma.AccountWhereInput {
  return { ...fiverrCohortWhere(filters, range), status: { in: [...IN_PROGRESS_STATUSES] } }
}

export function lostWhere(
  filters: ResolvedFilters,
  range: 'current' | 'previous' = 'current',
): Prisma.AccountWhereInput {
  return { ...fiverrCohortWhere(filters, range), status: 'LOST' }
}

export function cohortOpportunityWhere(
  filters: ResolvedFilters,
  range: 'current' | 'previous' = 'current',
): Prisma.OpportunityWhereInput {
  return {
    deletedAt: null,
    budget: { not: null },
    account: { is: fiverrCohortWhere(filters, range) },
  }
}

export function pipelineOpportunityWhere(
  scopeUserId: string | null,
  includeExcluded: boolean,
): Prisma.OpportunityWhereInput {
  const accountWhere = fiverrInboundAccountBaseWhere({ includeExcluded, scopeUserId })
  return { deletedAt: null, account: { is: accountWhere } }
}
