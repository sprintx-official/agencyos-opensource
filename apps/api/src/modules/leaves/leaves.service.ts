import { recordLeaveChange } from './leave-history'
import { Prisma, type LeaveStatus } from '@prisma/client'
import { effectiveRole } from '../../shared/access/access-state'
import { prisma } from '../../shared/lib/prisma'
import type { AttendanceLeaveReason, LeaveBalanceDTO, LeaveRequestDTO } from '@agencyos/types'
import { LEAVE_TYPES } from '@agencyos/types'
import { policyOn, currentPolicy } from '../../shared/lib/policy'
import { anniversaryLeaveEnabled, assertLeaveTypeEnabled, defaultQuota } from './leave-rules'
import { todayLocalDate } from '../attendance/attendance.service'
import { LeaveError } from './leave-error'
import {
  anniversaryAllocations,
  leavePeriodDTO,
  periodForLeave,
  resolveAnniversaryPeriod,
} from './leave-anniversary-allocation'
import { leaveRequestInclude, toRequestDTO } from './leaves.dto'
import { deductedDaysByType, yearBounds } from './leave-deduction.service'
import {
  countApprovedShortLeavesInMonth,
  normalizeShortPolicy,
  parseLeaveDate,
  totalDaysForKind,
} from './leaves.policy'

export { LeaveError } from './leave-error'

export async function getBalanceOnDate(
  userId: string,
  date = todayLocalDate(),
): Promise<LeaveBalanceDTO> {
  if (!anniversaryLeaveEnabled(date)) return getBalance(userId, date.getUTCFullYear(), date)

  const period = await resolveAnniversaryPeriod(prisma, userId, date)
  const [rows, shortLeavesUsedThisMonth] = await Promise.all([
    anniversaryAllocations(prisma, userId, period),
    countApprovedShortLeavesInMonth(prisma, userId, date),
  ])
  return {
    year: period.start.getUTCFullYear(),
    period: leavePeriodDTO(period),
    buckets: rows.map(({ type, totalDays, used, remaining }) => ({
      type,
      allocated: totalDays,
      used,
      remaining,
    })),
    shortLeavesUsedThisMonth,
    shortLeaveMonthlyLimit: policyOn(date).shortLeaveMonthlyLimit,
  }
}

export async function getBalance(
  userId: string,
  year: number,
  shortLeaveDate = new Date(),
): Promise<LeaveBalanceDTO> {
  const { from, to } = yearBounds(year)
  const [allocations, usedRows, shortLeavesUsedThisMonth, deducted] = await Promise.all([
    prisma.leaveAllocation.findMany({ where: { userId, year } }),
    prisma.leaveRequest.groupBy({
      by: ['type'],
      where: {
        userId,
        status: 'APPROVED',
        isUnpaid: false,
        type: { not: null },
        startDate: {
          gte: new Date(Date.UTC(year, 0, 1)),
          lt: new Date(Date.UTC(year + 1, 0, 1)),
        },
      },
      _sum: { totalDays: true },
    }),
    countApprovedShortLeavesInMonth(prisma, userId, shortLeaveDate),
    deductedDaysByType(prisma, userId, from, to),
  ])

  const usedByType = new Map<string, number>()
  for (const u of usedRows) {
    if (u.type !== null) usedByType.set(u.type, Number(u._sum.totalDays ?? 0))
  }
  for (const [type, days] of deducted) usedByType.set(type, (usedByType.get(type) ?? 0) + days)

  return {
    year,
    buckets: LEAVE_TYPES.map((type) => {
      const alloc = allocations.find(
        (a: Prisma.LeaveAllocationGetPayload<object>) => a.type === type,
      )
      const allocated = alloc ? Number(alloc.totalDays) : defaultQuota(type, from, to)
      const used = Math.max(0, (usedByType.get(type) ?? 0) + Number(alloc?.usedAdjustment ?? 0))
      return { type, allocated, used, remaining: allocated - used }
    }),
    shortLeavesUsedThisMonth,
    shortLeaveMonthlyLimit: policyOn(shortLeaveDate).shortLeaveMonthlyLimit,
  }
}

interface ApplyLeaveInput {
  type?: AttendanceLeaveReason
  kind: 'FULL_DAY' | 'HALF_DAY' | 'SHORT'
  half?: 'FIRST' | 'SECOND'
  startDate: string
  endDate: string
  shortStart?: string
  shortEnd?: string
  reason: string
}

// Snapshotted at apply: a later reassignment must not move an in-flight request.
async function resolveManagerUserId(
  client: Prisma.TransactionClient | typeof prisma,
  requesterUserId: string,
): Promise<string | null> {
  const profile = await client.employeeHrProfile.findUnique({
    where: { userId: requesterUserId },
    select: {
      reportsTo: {
        select: {
          userId: true,
          user: { select: { status: true, deletedAt: true } },
        },
      },
    },
  })
  const manager = profile?.reportsTo
  if (!manager || !currentPolicy().managerEndorsement) return null
  if (manager.user.status !== 'ACTIVE' || manager.user.deletedAt) return null
  if (manager.userId === requesterUserId) return null
  return manager.userId
}

export async function applyLeave(userId: string, input: ApplyLeaveInput): Promise<LeaveRequestDTO> {
  const startDate = parseLeaveDate(input.startDate)
  const endDate = parseLeaveDate(input.endDate)
  if (endDate < startDate) {
    throw new LeaveError('INVALID_RANGE', "End date can't be before the start date")
  }
  const period = await periodForLeave(prisma, userId, startDate, endDate)

  // PENDING counts too, or duplicates only collide at approval
  const overlap = await prisma.leaveRequest.findFirst({
    where: {
      userId,
      status: { in: ['PENDING', 'APPROVED'] },
      startDate: { lte: endDate },
      endDate: { gte: startDate },
    },
    select: { status: true },
  })
  if (overlap) {
    throw new LeaveError(
      'OVERLAP',
      overlap.status === 'PENDING'
        ? 'You already have a pending leave request covering these dates'
        : 'You already have an approved leave that overlaps this date range',
    )
  }

  // over-quota SHORT requests auto-convert to HALF_DAY
  const normalized = await normalizeShortPolicy(prisma, { userId, ...input })
  const { kind, half, shortStart, shortEnd } = normalized
  const totalDays = totalDaysForKind(kind, startDate, endDate)

  // HALF_DAY/SHORT types are chosen by HR at approval, so type stays null until then
  let type: AttendanceLeaveReason | null = null
  let isUnpaid = false
  if (kind === 'FULL_DAY') {
    if (!input.type) {
      throw new LeaveError('TYPE_REQUIRED', 'FULL_DAY requires a leave type')
    }
    assertLeaveTypeEnabled(input.type, startDate)
    type = input.type
    const buckets = period
      ? await anniversaryAllocations(prisma, userId, period)
      : (await getBalance(userId, startDate.getUTCFullYear())).buckets
    const bucket = buckets.find((b) => b.type === type)
    isUnpaid = (bucket?.remaining ?? 0) < totalDays
  }

  const created = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const created = await tx.leaveRequest.create({
      data: {
        userId,
        managerUserId: await resolveManagerUserId(tx, userId),
        type,
        kind,
        half,
        startDate,
        endDate,
        shortStart,
        shortEnd,
        totalDays: new Prisma.Decimal(totalDays),
        isUnpaid,
        reason: input.reason,
        status: 'PENDING',
      },
      include: leaveRequestInclude,
    })
    await tx.activityLog.create({
      data: {
        userId,
        action: 'CREATED',
        entityType: 'USER',
        entityId: userId,
        description: 'Employee applied for leave',
        metadata: { kind: 'leave', requestId: created.id },
      },
    })
    return created
  })
  return toRequestDTO(created)
}

export async function cancelMyRequest(userId: string, requestId: string): Promise<void> {
  await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const req = await tx.leaveRequest.findFirst({
      where: { id: requestId, userId },
    })
    if (!req) throw new LeaveError('NOT_FOUND', 'Request not found')
    if (req.status !== 'PENDING') {
      throw new LeaveError('NOT_PENDING', 'Only PENDING requests can be cancelled')
    }
    const after = await tx.leaveRequest.update({
      where: { id: requestId },
      data: { status: 'CANCELLED' },
    })
    await recordLeaveChange(tx, userId, req, after, 'Employee cancelled leave request')
  })
}

interface ListRequestsFilter {
  status?: LeaveStatus
}

export async function listMyRequests(
  userId: string,
  filter: ListRequestsFilter,
): Promise<LeaveRequestDTO[]> {
  const rows = await prisma.leaveRequest.findMany({
    where: { userId, ...(filter.status ? { status: filter.status } : {}) },
    include: leaveRequestInclude,
    orderBy: { createdAt: 'desc' },
  })
  return rows.map(toRequestDTO)
}

export async function listInbox(
  approverId: string,
  filter: ListRequestsFilter,
): Promise<LeaveRequestDTO[]> {
  const approver = await prisma.user.findUnique({
    where: { id: approverId },
    select: { role: true },
  })
  if (!approver) throw new LeaveError('NOT_FOUND', 'User not found')

  const role = effectiveRole(approverId, approver.role, 'leave')
  const isHrOrOwner = role === 'HR' || role === 'OWNER'

  // HR is the final approver and may act at any stage; a manager sees only their unendorsed queue.
  const scope: Prisma.LeaveRequestWhereInput = isHrOrOwner
    ? {}
    : { managerUserId: approverId, managerApprovedAt: null }

  const rows = await prisma.leaveRequest.findMany({
    where: {
      ...scope,
      ...(filter.status ? { status: filter.status } : { status: 'PENDING' }),
    },
    include: leaveRequestInclude,
    orderBy: { createdAt: 'asc' },
  })
  return rows.map(toRequestDTO)
}

interface InboxMeta {
  isApprover: boolean
  reportsCount: number
}

export async function getInboxMeta(userId: string): Promise<InboxMeta> {
  const [user, profile] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { role: true } }),
    prisma.employeeHrProfile.findUnique({ where: { userId }, select: { id: true } }),
  ])
  if (!user) throw new LeaveError('NOT_FOUND', 'User not found')
  const reportsCount = profile
    ? await prisma.employeeHrProfile.count({ where: { reportsToId: profile.id } })
    : 0
  const role = effectiveRole(userId, user.role, 'leave')
  return {
    isApprover: role === 'HR' || role === 'OWNER',
    reportsCount,
  }
}
