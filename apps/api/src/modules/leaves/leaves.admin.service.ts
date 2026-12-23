import { Prisma, type LeaveStatus } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import type { AttendanceLeaveReason, LeaveAllocationDTO, LeaveRequestDTO } from '@agencyos/types'
import { LEAVE_TYPES } from '@agencyos/types'
import { defaultQuota } from './leave-rules'
import { leaveRequestInclude, toAllocationDTO, toRequestDTO } from './leaves.dto'
import { deductedDaysByType, yearBounds } from './leave-deduction.service'

interface UpsertAllocationInput {
  userId: string
  year: number
  type: AttendanceLeaveReason
  totalDays: number
  used?: number | null
  note: string | null | undefined
}

async function computeUsedForType(
  userId: string,
  year: number,
  type: AttendanceLeaveReason,
): Promise<number> {
  const { from, to } = yearBounds(year)
  const [agg, deducted] = await Promise.all([
    prisma.leaveRequest.aggregate({
      where: {
        userId,
        type,
        status: 'APPROVED',
        isUnpaid: false,
        startDate: {
          gte: new Date(Date.UTC(year, 0, 1)),
          lt: new Date(Date.UTC(year + 1, 0, 1)),
        },
      },
      _sum: { totalDays: true },
    }),
    deductedDaysByType(prisma, userId, from, to, type),
  ])
  return Number(agg._sum.totalDays ?? 0) + (deducted.get(type) ?? 0)
}

export async function upsertAllocation(input: UpsertAllocationInput): Promise<LeaveAllocationDTO> {
  const computed = await computeUsedForType(input.userId, input.year, input.type)
  const adjustment =
    input.used === undefined
      ? undefined
      : input.used === null
        ? null
        : new Prisma.Decimal(input.used).minus(computed)
  const row = await prisma.leaveAllocation.upsert({
    where: {
      userId_year_type: { userId: input.userId, year: input.year, type: input.type },
    },
    create: {
      userId: input.userId,
      year: input.year,
      type: input.type,
      totalDays: new Prisma.Decimal(input.totalDays),
      usedAdjustment: adjustment,
      note: input.note ?? null,
    },
    update: {
      totalDays: new Prisma.Decimal(input.totalDays),
      usedAdjustment: adjustment,
      note: input.note === undefined ? undefined : input.note,
    },
  })
  return toAllocationDTO(row, computed)
}

export async function listAllocations(userId: string, year: number): Promise<LeaveAllocationDTO[]> {
  const { from, to } = yearBounds(year)
  const [rows, usedRows, deducted] = (await Promise.all([
    prisma.leaveAllocation.findMany({ where: { userId, year } }),
    prisma.leaveRequest.groupBy({
      by: ['type'],
      where: {
        userId,
        status: 'APPROVED',
        isUnpaid: false,
        startDate: {
          gte: new Date(Date.UTC(year, 0, 1)),
          lt: new Date(Date.UTC(year + 1, 0, 1)),
        },
      },
      _sum: { totalDays: true },
    }),
    deductedDaysByType(prisma, userId, from, to),
  ])) as [
    Prisma.LeaveAllocationGetPayload<object>[],
    { type: AttendanceLeaveReason | null; _sum: { totalDays: Prisma.Decimal | null } }[],
    Map<AttendanceLeaveReason, number>,
  ]
  const byType = new Map(rows.map((r) => [r.type, r] as const))
  const usedByType = new Map<AttendanceLeaveReason | null, number>(
    usedRows.map((u) => [u.type, Number(u._sum.totalDays ?? 0)] as const),
  )

  const out: LeaveAllocationDTO[] = []
  for (const type of LEAVE_TYPES) {
    const used = (usedByType.get(type) ?? 0) + (deducted.get(type) ?? 0)
    const row = byType.get(type)
    if (row) {
      out.push(toAllocationDTO(row, used))
    } else {
      out.push({
        id: '',
        userId,
        year,
        type,
        totalDays: defaultQuota(type, from, to),
        used,
        remaining: defaultQuota(type, from, to) - used,
        note: null,
      })
    }
  }
  return out
}

interface ListAllRequestsFilter {
  status?: LeaveStatus
  userId?: string
  type?: AttendanceLeaveReason
  from?: string
  to?: string
}

function parseDateOpt(s: string | undefined): Date | undefined {
  if (!s) return undefined
  const [y, m, d] = s.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d))
}

export async function listAllRequests(filter: ListAllRequestsFilter): Promise<LeaveRequestDTO[]> {
  const where: Prisma.LeaveRequestWhereInput = {}
  if (filter.status) where.status = filter.status
  if (filter.userId) where.userId = filter.userId
  if (filter.type) where.type = filter.type
  const from = parseDateOpt(filter.from)
  const to = parseDateOpt(filter.to)
  if (from) where.endDate = { gte: from }
  if (to) where.startDate = { lte: to }
  const rows = await prisma.leaveRequest.findMany({
    where,
    include: leaveRequestInclude,
    orderBy: { createdAt: 'desc' },
  })
  return rows.map(toRequestDTO)
}
