import { Prisma } from '@prisma/client'
import type {
  AnniversaryLeaveAllocationsDTO,
  AttendanceLeaveReason,
  LeaveAllocationDTO,
  LeavePeriodDTO,
} from '@agencyos/types'
import { LEAVE_TYPES } from '@agencyos/types'
import { anniversaryLeaveEnabled, defaultQuota } from './leave-rules'
import { todayLocalDate } from '../attendance/attendance.service'
import { prisma } from '../../shared/lib/prisma'
import { LeaveError } from './leave-error'
import {
  anniversaryPeriod,
  assertInLeavePeriod,
  daysInPeriod,
  type LeavePeriod,
} from './leave-period'
import { toAllocationDTO } from './leaves.dto'
import { deductedDaysByType } from './leave-deduction.service'
import { parseLeaveDate } from './leaves.policy'

export async function resolveAnniversaryPeriod(
  db: Prisma.TransactionClient,
  userId: string,
  date: Date,
): Promise<LeavePeriod> {
  const profile = await db.employeeHrProfile.findUnique({
    where: { userId },
    select: { joiningDate: true },
  })
  if (!profile?.joiningDate) {
    throw new LeaveError('JOINING_DATE_REQUIRED', 'Ask HR to set the employee’s joining date')
  }
  return anniversaryPeriod(profile.joiningDate, date)
}

export async function periodForLeave(
  db: Prisma.TransactionClient,
  userId: string,
  start: Date,
  end: Date,
): Promise<LeavePeriod | undefined> {
  const period = anniversaryLeaveEnabled(start)
    ? await resolveAnniversaryPeriod(db, userId, start)
    : undefined
  assertInLeavePeriod(start, end, period)
  return period
}

export function leavePeriodDTO(period: LeavePeriod): LeavePeriodDTO {
  return {
    periodStart: period.start.toISOString().slice(0, 10),
    nextPeriodStart: period.end.toISOString().slice(0, 10),
  }
}

async function usedByType(
  db: Prisma.TransactionClient,
  userId: string,
  period: LeavePeriod,
  type?: AttendanceLeaveReason,
  excludeRequestId?: string,
): Promise<Map<AttendanceLeaveReason, number>> {
  const requests = await db.leaveRequest.findMany({
    where: {
      userId,
      status: 'APPROVED',
      isUnpaid: false,
      type: type ?? { not: null },
      startDate: { lt: period.end },
      endDate: { gte: period.start },
      ...(excludeRequestId ? { id: { not: excludeRequestId } } : {}),
    },
    select: { type: true, startDate: true, endDate: true, totalDays: true },
  })
  const used = await deductedDaysByType(db, userId, period.start, period.end, type)
  for (const request of requests) {
    if (request.type) {
      used.set(request.type, (used.get(request.type) ?? 0) + daysInPeriod(request, period))
    }
  }
  return used
}

export async function anniversaryAllocations(
  db: Prisma.TransactionClient,
  userId: string,
  period: LeavePeriod,
  excludeRequestId?: string,
): Promise<LeaveAllocationDTO[]> {
  const rows = await db.anniversaryLeaveAllocation.findMany({
    where: { userId, periodStart: period.start },
  })
  const used = await usedByType(db, userId, period, undefined, excludeRequestId)
  const year = period.start.getUTCFullYear()
  return LEAVE_TYPES.map((type) => {
    const row = rows.find((entry) => entry.type === type)
    const computed = used.get(type) ?? 0
    return row
      ? toAllocationDTO({ ...row, year }, computed)
      : {
          id: '',
          userId,
          year,
          type,
          totalDays: defaultQuota(type, period.start, period.end),
          used: computed,
          remaining: defaultQuota(type, period.start, period.end) - computed,
          note: null,
        }
  })
}

export async function listAnniversaryAllocations(
  userId: string,
  date: Date,
): Promise<AnniversaryLeaveAllocationsDTO> {
  const period = await resolveAnniversaryPeriod(prisma, userId, date)
  return {
    ...leavePeriodDTO(period),
    active: anniversaryLeaveEnabled(todayLocalDate()),
    allocations: await anniversaryAllocations(prisma, userId, period),
  }
}

export async function lockAnniversaryAllocations(
  db: Prisma.TransactionClient,
  userId: string,
): Promise<void> {
  await db.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtext('anniversary_leave_allocations'), hashtext(${userId}))`
}

interface UpsertAllocationInput {
  userId: string
  periodStart: string
  type: AttendanceLeaveReason
  totalDays: number
  used?: number | null
  note?: string | null
}

export async function upsertAnniversaryAllocation(
  input: UpsertAllocationInput,
): Promise<LeaveAllocationDTO> {
  return prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const { userId, type } = input
    const period = await resolveAnniversaryPeriod(tx, userId, parseLeaveDate(input.periodStart))
    if (leavePeriodDTO(period).periodStart !== input.periodStart) {
      throw new LeaveError(
        'INVALID_PERIOD_START',
        'Refresh the employee’s leave period before saving',
      )
    }
    await lockAnniversaryAllocations(tx, userId)
    const used = (await usedByType(tx, userId, period, type)).get(type) ?? 0
    const usedAdjustment =
      input.used == null ? input.used : new Prisma.Decimal(input.used).minus(used)
    const values = {
      totalDays: new Prisma.Decimal(input.totalDays),
      usedAdjustment,
      note: input.note,
    }
    const key = { userId, periodStart: period.start, type }
    const row = await tx.anniversaryLeaveAllocation.upsert({
      where: { userId_periodStart_type: key },
      create: { ...key, ...values },
      update: values,
    })
    return toAllocationDTO({ ...row, year: period.start.getUTCFullYear() }, used)
  })
}
