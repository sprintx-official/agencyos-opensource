import { Prisma } from '@prisma/client'
import { AttendanceConflictError, todayLocalDate } from './attendance.service'
import { computeLate } from './shift.service'
import { companyParts } from '../../shared/lib/policy'

export async function logEdit(
  tx: Prisma.TransactionClient,
  actorId: string,
  subjectUserId: string,
  recordId: string,
  description: string,
  metadata: Record<string, unknown>,
  action: 'UPDATED' | 'CREATED' = 'UPDATED',
): Promise<void> {
  await tx.activityLog.create({
    data: {
      userId: actorId,
      action,
      entityType: 'USER',
      entityId: subjectUserId,
      description,
      metadata: { ...metadata, kind: 'attendance', recordId } as Prisma.InputJsonValue,
    },
  })
}

export function assertOrder(
  startedAt: Date | null | undefined,
  endedAt: Date | null | undefined,
): void {
  if (startedAt && endedAt && endedAt.getTime() <= startedAt.getTime()) {
    throw new AttendanceConflictError('INVALID_TIME_RANGE', 'End time must be after start time')
  }
}

export function parseLocalDate(yyyyMmDd: string): Date {
  const [y, m, d] = yyyyMmDd.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d))
}

export function isFutureDate(yyyyMmDd: string): boolean {
  return parseLocalDate(yyyyMmDd).getTime() > todayLocalDate().getTime()
}

export function assertWithinLocalDay(
  date: Date,
  checkedInAt: Date,
  checkedOutAt: Date | null,
): void {
  const day = date.toISOString().slice(0, 10)
  const onDate = (t: Date) => companyParts(t).date === day
  if (!onDate(checkedInAt) || (checkedOutAt && !onDate(checkedOutAt))) {
    throw new AttendanceConflictError(
      'INVALID_TIME_RANGE',
      'Check-in/out times must fall on the given date',
    )
  }
}

export async function clearLeaveRecord(
  tx: Prisma.TransactionClient,
  actorId: string,
  recordId: string,
): Promise<void> {
  const before = await tx.attendanceRecord.findUnique({
    where: { id: recordId },
    include: { segments: true },
  })
  if (!before) throw new AttendanceConflictError('NOT_FOUND', 'Record not found')
  if (before.status !== 'ON_LEAVE' && !before.leaveRequestId) {
    throw new AttendanceConflictError('NOT_ON_LEAVE', 'Record is not on leave')
  }

  const hadWork = Boolean(before.checkedInAt) || before.segments.length > 0
  if (hadWork) {
    await tx.attendanceRecord.update({
      where: { id: recordId },
      data: {
        status: before.checkedOutAt ? 'CLOSED' : 'MISSED_CHECKOUT',
        leaveReason: null,
        leaveNote: null,
      },
    })
  } else {
    await tx.attendanceRecord.delete({ where: { id: recordId } })
  }

  await logEdit(tx, actorId, before.userId, recordId, 'Cleared leave from attendance', {
    previousReason: before.leaveReason,
    restored: hadWork,
  })
}

export async function recomputeLateForCheckIn(
  tx: Prisma.TransactionClient,
  recordId: string,
  checkedInAt: Date,
): Promise<void> {
  const record = await tx.attendanceRecord.findUniqueOrThrow({
    where: { id: recordId },
    include: { user: { include: { shift: true } } },
  })
  if (record.checkedInAt && record.checkedInAt.getTime() === checkedInAt.getTime()) return

  const approvedShort: { shortStart: string | null; shortEnd: string | null }[] =
    await tx.leaveRequest.findMany({
      where: {
        userId: record.userId,
        status: 'APPROVED',
        kind: 'SHORT',
        startDate: record.date,
      },
      select: { shortStart: true, shortEnd: true },
    })
  const shortLeaveWindows = approvedShort
    .filter((s) => s.shortStart && s.shortEnd)
    .map((s) => ({ start: s.shortStart as string, end: s.shortEnd as string }))

  const { isLate, lateMinutes, snapshot } = computeLate({
    shift: record.user.shift
      ? {
          startTime: record.user.shift.startTime,
          endTime: record.user.shift.endTime,
          graceMinutes: record.user.shift.graceMinutes,
          workingDays: record.user.shift.workingDays,
        }
      : null,
    checkInAt: checkedInAt,
    shortLeaveWindows,
  })

  await tx.attendanceRecord.update({
    where: { id: recordId },
    data: {
      checkedInAt,
      isLate,
      lateMinutes,
      expectedStart: snapshot?.expectedStart ?? null,
      expectedEnd: snapshot?.expectedEnd ?? null,
      graceMinutesApplied: snapshot?.graceMinutesApplied ?? null,
    },
  })
}
