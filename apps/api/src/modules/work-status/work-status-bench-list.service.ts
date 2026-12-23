import { type Prisma, type WorkRequestStatus } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'

const personSelect = { id: true, firstName: true, lastName: true } satisfies Prisma.UserSelect

const benchRequestSelect = {
  id: true,
  date: true,
  hours: true,
  reason: true,
  note: true,
  status: true,
  reviewNote: true,
  reviewedAt: true,
  createdAt: true,
  user: { select: personSelect },
  reviewedBy: { select: personSelect },
} satisfies Prisma.BenchRequestSelect

type BenchRequestRow = Prisma.BenchRequestGetPayload<{ select: typeof benchRequestSelect }>

export interface BenchRequestFilter {
  status?: WorkRequestStatus
  userId?: string
  from?: string
  to?: string
  limit: number
}

export interface BenchRequestListItem {
  id: string
  date: string
  hours: number
  reason: string
  note: string | null
  status: string
  reviewNote: string | null
  reviewedAt: string | null
  createdAt: string
  user: { id: string; firstName: string; lastName: string }
  reviewedBy: { id: string; firstName: string; lastName: string } | null
}

function dateRange(from?: string, to?: string) {
  if (!from && !to) return {}
  return {
    date: {
      ...(from ? { gte: new Date(`${from}T00:00:00.000Z`) } : {}),
      ...(to ? { lte: new Date(`${to}T00:00:00.000Z`) } : {}),
    },
  }
}

export async function listBenchRequests(
  filter: BenchRequestFilter,
): Promise<{ items: BenchRequestListItem[]; totalCount: number }> {
  const where = {
    ...(filter.status ? { status: filter.status } : {}),
    ...(filter.userId ? { userId: filter.userId } : {}),
    ...dateRange(filter.from, filter.to),
  }
  const [totalCount, rows]: [number, BenchRequestRow[]] = await Promise.all([
    prisma.benchRequest.count({ where }),
    prisma.benchRequest.findMany({
      where,
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
      take: filter.limit,
      select: benchRequestSelect,
    }),
  ])
  return {
    totalCount,
    items: rows.map((row) => ({
      id: row.id,
      date: row.date.toISOString().slice(0, 10),
      hours: Number(row.hours),
      reason: row.reason,
      note: row.note,
      status: row.status,
      reviewNote: row.reviewNote,
      reviewedAt: row.reviewedAt?.toISOString() ?? null,
      createdAt: row.createdAt.toISOString(),
      user: row.user,
      reviewedBy: row.reviewedBy,
    })),
  }
}
