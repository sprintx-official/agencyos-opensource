import { prisma } from '../../../shared/lib/prisma'
import {
  fiverrInboundAccountBaseWhere,
  rangeBounds,
  type ResolvedFilters,
} from '../fiverr-dashboard.helpers'

interface RevenueGroup {
  totalRevenue: number
  orders: number
  avgOrderValue: number
}

interface RevenueAnalysis {
  newLeads: RevenueGroup
  olderLeads: RevenueGroup
  total: RevenueGroup
}

function emptyGroup(): { sum: number; count: number } {
  return { sum: 0, count: 0 }
}

function toGroup(g: { sum: number; count: number }): RevenueGroup {
  return {
    totalRevenue: g.sum,
    orders: g.count,
    avgOrderValue: g.count > 0 ? Math.round(g.sum / g.count) : 0,
  }
}

export async function getRevenueAnalysis(filters: ResolvedFilters): Promise<RevenueAnalysis> {
  const { from, to } = rangeBounds(filters, 'current')

  const accountWhere = fiverrInboundAccountBaseWhere(filters)

  const deliverables = await prisma.deliverable.findMany({
    where: {
      deletedAt: null,
      startDate: { gte: from, lte: to },
      project: { is: { account: { is: accountWhere } } },
    },
    select: {
      budget: true,
      project: { select: { account: { select: { contactedAt: true } } } },
    },
  })

  const newG = emptyGroup()
  const olderG = emptyGroup()

  for (const d of deliverables) {
    const value = Number(d.budget ?? 0)
    const contactedAt = d.project?.account?.contactedAt ?? null
    const isNew = contactedAt != null && contactedAt >= from && contactedAt <= to
    const target = isNew ? newG : olderG
    target.sum += value
    target.count += 1
  }

  const total = { sum: newG.sum + olderG.sum, count: newG.count + olderG.count }

  return {
    newLeads: toGroup(newG),
    olderLeads: toGroup(olderG),
    total: toGroup(total),
  }
}
