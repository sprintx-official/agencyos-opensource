import { leaveChanges } from './leave-history'
import { Prisma } from '@prisma/client'
import type {
  AdminApprovedLeaveInput,
  AttendanceLeaveReason,
  LeaveKind,
  LeaveRequestDTO,
} from '@agencyos/types'
import { prisma } from '../../shared/lib/prisma'
import {
  anniversaryAllocations,
  lockAnniversaryAllocations,
  periodForLeave,
} from './leave-anniversary-allocation'
import { anniversaryLeaveEnabled, assertLeaveTypeEnabled, defaultQuota } from './leave-rules'
import { LeaveError } from './leaves.service'
import { leaveRequestInclude, toRequestDTO } from './leaves.dto'
import { deductedDaysByType, yearBounds } from './leave-deduction.service'
import { normalizeShortPolicy, parseLeaveDate, totalDaysForKind } from './leaves.policy'

function eachDateInclusive(start: Date, end: Date): Date[] {
  const dates: Date[] = []
  for (let date = new Date(start); date <= end; date = new Date(date.getTime() + 86_400_000)) {
    dates.push(new Date(date))
  }
  return dates
}

async function createOrLinkAttendance(
  tx: Prisma.TransactionClient,
  input: {
    userId: string
    date: Date
    type: AttendanceLeaveReason
    reason: string
    requestId: string
    kind: LeaveKind
  },
): Promise<void> {
  const existing = await tx.attendanceRecord.findUnique({
    where: { userId_date: { userId: input.userId, date: input.date } },
    include: { segments: true, breaks: true },
  })
  if (!existing) {
    await tx.attendanceRecord.create({
      data: {
        userId: input.userId,
        date: input.date,
        status: 'ON_LEAVE',
        leaveReason: input.type,
        leaveNote: input.reason,
        leaveRequestId: input.requestId,
      },
    })
    return
  }
  const isEmptyOnLeave =
    existing.status === 'ON_LEAVE' &&
    existing.leaveRequestId === null &&
    existing.checkedInAt === null &&
    existing.segments.length === 0 &&
    existing.breaks.length === 0
  if (isEmptyOnLeave) {
    await tx.attendanceRecord.update({
      where: { id: existing.id },
      data: {
        leaveReason: input.type,
        leaveNote: input.reason,
        leaveRequestId: input.requestId,
      },
    })
    return
  }
  if (input.kind === 'HALF_DAY') {
    await tx.attendanceRecord.update({
      where: { id: existing.id },
      data: {
        leaveReason: input.type,
        leaveNote: input.reason,
        leaveRequestId: input.requestId,
      },
    })
    return
  }
  if (existing.status === 'OPEN') {
    throw new LeaveError('ACTIVE_CHECK_IN', 'Employee has an active check-in for this date')
  }
  throw new LeaveError('WORK_LOGGED', 'Attendance already contains work for this date')
}

async function remainingForType(
  tx: Prisma.TransactionClient,
  userId: string,
  year: number,
  type: AttendanceLeaveReason,
  excludeRequestId?: string,
): Promise<number> {
  const { from, to } = yearBounds(year)
  const [allocation, used, deducted] = await Promise.all([
    tx.leaveAllocation.findUnique({
      where: { userId_year_type: { userId, year, type } },
    }),
    tx.leaveRequest.aggregate({
      where: {
        userId,
        type,
        status: 'APPROVED',
        isUnpaid: false,
        startDate: {
          gte: new Date(Date.UTC(year, 0, 1)),
          lt: new Date(Date.UTC(year + 1, 0, 1)),
        },
        ...(excludeRequestId ? { id: { not: excludeRequestId } } : {}),
      },
      _sum: { totalDays: true },
    }),
    deductedDaysByType(tx, userId, from, to, type),
  ])
  const allocated = Number(allocation?.totalDays ?? defaultQuota(type, from, to))
  const consumed = Math.max(
    0,
    Number(used._sum.totalDays ?? 0) +
      (deducted.get(type) ?? 0) +
      Number(allocation?.usedAdjustment ?? 0),
  )
  return allocated - consumed
}

async function assertNoOverlap(
  tx: Prisma.TransactionClient,
  userId: string,
  startDate: Date,
  endDate: Date,
  excludeRequestId?: string,
): Promise<void> {
  const overlap = await tx.leaveRequest.findFirst({
    where: {
      userId,
      status: { in: ['PENDING', 'APPROVED'] },
      startDate: { lte: endDate },
      endDate: { gte: startDate },
      ...(excludeRequestId ? { id: { not: excludeRequestId } } : {}),
    },
    select: { status: true },
  })
  if (overlap) {
    throw new LeaveError(
      'OVERLAP',
      overlap.status === 'PENDING'
        ? 'This employee has a pending request for these dates — approve or reject it instead'
        : 'This request overlaps an already-approved leave',
    )
  }
}

async function buildApprovedValues(
  tx: Prisma.TransactionClient,
  input: AdminApprovedLeaveInput,
  excludeRequestId?: string,
  keptType?: AttendanceLeaveReason | null,
) {
  const startDate = parseLeaveDate(input.startDate)
  const endDate = parseLeaveDate(input.endDate)
  if (endDate < startDate) {
    throw new LeaveError('INVALID_RANGE', "End date can't be before the start date")
  }
  const period = await periodForLeave(tx, input.userId, startDate, endDate)
  const normalized = await normalizeShortPolicy(tx, input, excludeRequestId)
  const totalDays = totalDaysForKind(normalized.kind, startDate, endDate)
  const type = normalized.kind === 'SHORT' ? null : input.type
  // Editing a leave keeps its type even if that type has since been switched off.
  if (type && type !== keptType) assertLeaveTypeEnabled(type, startDate)
  let remaining = 0
  if (type) {
    if (period) {
      const rows = await anniversaryAllocations(tx, input.userId, period, excludeRequestId)
      remaining = rows.find((row) => row.type === type)?.remaining ?? 0
    } else {
      remaining = await remainingForType(
        tx,
        input.userId,
        startDate.getUTCFullYear(),
        type,
        excludeRequestId,
      )
    }
  }
  return {
    startDate,
    endDate,
    type,
    kind: normalized.kind,
    half: normalized.half,
    shortStart: normalized.shortStart,
    shortEnd: normalized.shortEnd,
    totalDays,
    isUnpaid: type ? remaining < totalDays : false,
  }
}

async function deleteLinkedAttendance(
  tx: Prisma.TransactionClient,
  requestId: string,
  kind: LeaveKind,
): Promise<void> {
  const rows = await tx.attendanceRecord.findMany({
    where: { leaveRequestId: requestId },
    include: { segments: true, breaks: true },
  })
  for (const row of rows) {
    const isEmptyLeave =
      row.status === 'ON_LEAVE' &&
      row.checkedInAt === null &&
      row.checkedOutAt === null &&
      row.segments.length === 0 &&
      row.breaks.length === 0
    if (isEmptyLeave) {
      await tx.attendanceRecord.delete({ where: { id: row.id } })
      continue
    }
    if (kind === 'HALF_DAY') {
      await tx.attendanceRecord.update({
        where: { id: row.id },
        data: {
          leaveReason: null,
          leaveNote: null,
          leaveRequestId: null,
        },
      })
      continue
    }
    throw new LeaveError('WORK_LOGGED', 'Cannot edit leave because attendance contains work')
  }
}

async function logApprovedLeave(
  tx: Prisma.TransactionClient,
  actorId: string,
  request: { id: string; userId: string; kind: string },
  action: 'CREATED' | 'UPDATED',
  changes?: ReturnType<typeof leaveChanges>,
): Promise<void> {
  await tx.activityLog.create({
    data: {
      userId: actorId,
      action,
      entityType: 'USER',
      entityId: request.userId,
      description: action === 'CREATED' ? 'Approved employee leave' : 'Updated approved leave',
      metadata: {
        kind: 'leave',
        requestId: request.id,
        leaveKind: request.kind,
        ...(changes ? { changes } : {}),
      },
    },
  })
}

export async function createApprovedLeave(
  actorId: string,
  input: AdminApprovedLeaveInput,
): Promise<LeaveRequestDTO> {
  const row = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    if (anniversaryLeaveEnabled(parseLeaveDate(input.startDate)))
      await lockAnniversaryAllocations(tx, input.userId)
    const values = await buildApprovedValues(tx, input)
    await assertNoOverlap(tx, input.userId, values.startDate, values.endDate)
    const request = await tx.leaveRequest.create({
      data: {
        userId: input.userId,
        ...values,
        totalDays: new Prisma.Decimal(values.totalDays),
        reason: input.reason,
        status: 'APPROVED',
        approverId: actorId,
        decidedAt: new Date(),
      },
    })
    if (values.kind !== 'SHORT') {
      for (const date of eachDateInclusive(values.startDate, values.endDate)) {
        await createOrLinkAttendance(tx, {
          userId: input.userId,
          date,
          type: values.type!,
          reason: input.reason,
          requestId: request.id,
          kind: values.kind,
        })
      }
    }
    await logApprovedLeave(tx, actorId, request, 'CREATED')
    return tx.leaveRequest.findUniqueOrThrow({
      where: { id: request.id },
      include: leaveRequestInclude,
    })
  })
  return toRequestDTO(row)
}

export async function updateApprovedLeave(
  actorId: string,
  requestId: string,
  input: AdminApprovedLeaveInput,
): Promise<LeaveRequestDTO> {
  const row = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    if (anniversaryLeaveEnabled(parseLeaveDate(input.startDate)))
      await lockAnniversaryAllocations(tx, input.userId)
    const existing = await tx.leaveRequest.findUnique({ where: { id: requestId } })
    if (!existing) throw new LeaveError('NOT_FOUND', 'Request not found')
    if (existing.status !== 'APPROVED') {
      throw new LeaveError('NOT_APPROVED', 'Only APPROVED requests can be edited')
    }
    if (existing.userId !== input.userId) {
      throw new LeaveError('USER_MISMATCH', 'Request does not belong to this employee')
    }
    const values = await buildApprovedValues(tx, input, requestId, existing.type)
    await assertNoOverlap(tx, input.userId, values.startDate, values.endDate, requestId)
    await deleteLinkedAttendance(tx, requestId, values.kind)
    const request = await tx.leaveRequest.update({
      where: { id: requestId },
      data: {
        ...values,
        totalDays: new Prisma.Decimal(values.totalDays),
        reason: input.reason,
      },
    })
    if (values.kind !== 'SHORT') {
      for (const date of eachDateInclusive(values.startDate, values.endDate)) {
        await createOrLinkAttendance(tx, {
          userId: input.userId,
          date,
          type: values.type!,
          reason: input.reason,
          requestId,
          kind: values.kind,
        })
      }
    }
    await logApprovedLeave(tx, actorId, request, 'UPDATED', leaveChanges(existing, request))
    return tx.leaveRequest.findUniqueOrThrow({
      where: { id: requestId },
      include: leaveRequestInclude,
    })
  })
  return toRequestDTO(row)
}
