import { prisma } from '../../../shared/lib/prisma'
import { USER_PUBLIC_SELECT } from '../../../shared/lib/prisma-selects'
import {
  fiverrInboundAccountBaseWhere,
  rangeBounds,
  type ResolvedFilters,
} from '../fiverr-dashboard.helpers'

type RevenueDrilldownMetric = 'total' | 'new' | 'older'

export function isRevenueDrilldownMetric(value: string): value is RevenueDrilldownMetric {
  return value === 'total' || value === 'new' || value === 'older'
}

const RECORD_LIMIT = 200

interface FlatRow {
  [key: string]: unknown
  project: { id: string; name: string } | null
  account: { id: string; name: string } | null
}

function flatten(
  row: {
    project: { id: string; name: string; account: { id: string; name: string } | null } | null
  } & Record<string, unknown>,
): FlatRow {
  const { project, ...rest } = row
  return {
    ...rest,
    project: project ? { id: project.id, name: project.name } : null,
    account: project?.account ? { id: project.account.id, name: project.account.name } : null,
  }
}

export async function getRevenueDrilldown(
  metric: RevenueDrilldownMetric,
  filters: ResolvedFilters,
): Promise<{ rows: FlatRow[]; total: number }> {
  const { from, to } = rangeBounds(filters, 'current')

  const accountWhere = fiverrInboundAccountBaseWhere(filters)
  if (metric === 'new') {
    accountWhere.contactedAt = { gte: from, lte: to }
  } else if (metric === 'older') {
    accountWhere.NOT = { contactedAt: { gte: from, lte: to } }
  }

  const rows = await prisma.deliverable.findMany({
    where: {
      deletedAt: null,
      startDate: { gte: from, lte: to },
      project: { is: { account: { is: accountWhere } } },
    },
    include: {
      project: {
        select: { id: true, name: true, account: { select: { id: true, name: true } } },
      },
      assignedTo: { select: USER_PUBLIC_SELECT },
      salesChannel: { select: { id: true, name: true } },
    },
    orderBy: { startDate: 'desc' },
    take: RECORD_LIMIT,
  })

  const data = rows.map(flatten)
  return { rows: data, total: data.length }
}
