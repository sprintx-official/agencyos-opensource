import type { LeaveHalf, LeaveKind } from '@agencyos/types'
import { LEAVE_KIND_DAYS } from '@agencyos/types'
import { policyOn } from '../../shared/lib/policy'
import { LeaveError } from './leave-error'
import { prisma } from '../../shared/lib/prisma'

type LeaveDb = Pick<typeof prisma, 'leaveRequest'>

interface ShortPolicyInput {
  userId: string
  kind: LeaveKind
  half?: LeaveHalf
  startDate: string
  shortStart?: string
  shortEnd?: string
}

interface NormalizedLeaveKind {
  kind: LeaveKind
  half: LeaveHalf | null
  shortStart: string | null
  shortEnd: string | null
}

export function parseLeaveDate(value: string): Date {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day))
}

function monthBoundsForDate(date: Date): { start: Date; end: Date } {
  return {
    start: new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1)),
    end: new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1)),
  }
}

function minutesOf(value: string): number {
  const [hours, minutes] = value.split(':').map(Number)
  return hours * 60 + minutes
}

export function totalDaysForKind(kind: LeaveKind, start: Date, end: Date): number {
  if (kind !== 'FULL_DAY') return LEAVE_KIND_DAYS[kind]
  return Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1
}

export async function countApprovedShortLeavesInMonth(
  db: LeaveDb,
  userId: string,
  date: Date,
  excludeRequestId?: string,
): Promise<number> {
  const { start, end } = monthBoundsForDate(date)
  return db.leaveRequest.count({
    where: {
      userId,
      status: 'APPROVED',
      kind: 'SHORT',
      startDate: { gte: start, lt: end },
      ...(excludeRequestId ? { id: { not: excludeRequestId } } : {}),
    },
  })
}

export async function normalizeShortPolicy(
  db: LeaveDb,
  input: ShortPolicyInput,
  excludeRequestId?: string,
): Promise<NormalizedLeaveKind> {
  if (input.kind === 'FULL_DAY') {
    return { kind: 'FULL_DAY', half: null, shortStart: null, shortEnd: null }
  }
  if (input.kind === 'HALF_DAY') {
    return { kind: 'HALF_DAY', half: input.half ?? null, shortStart: null, shortEnd: null }
  }
  const date = parseLeaveDate(input.startDate)
  const rules = policyOn(date)
  if (
    input.shortStart &&
    input.shortEnd &&
    minutesOf(input.shortEnd) - minutesOf(input.shortStart) > rules.shortLeaveMaxMinutes
  ) {
    throw new LeaveError(
      'SHORT_TOO_LONG',
      `Short leave cannot exceed ${rules.shortLeaveMaxMinutes} minutes`,
    )
  }
  const used = await countApprovedShortLeavesInMonth(db, input.userId, date, excludeRequestId)
  if (used >= rules.shortLeaveMonthlyLimit) {
    return {
      kind: 'HALF_DAY',
      half:
        (input.shortStart ?? rules.defaultShiftStart) < rules.halfDaySplitTime ? 'FIRST' : 'SECOND',
      shortStart: null,
      shortEnd: null,
    }
  }
  return {
    kind: 'SHORT',
    half: null,
    shortStart: input.shortStart ?? null,
    shortEnd: input.shortEnd ?? null,
  }
}
