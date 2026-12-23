import { Prisma, type AttendanceLocation } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { aggregate } from './attendance.aggregate'
import { computeLate, COMPANY_TZ_OFFSET_MINUTES } from './shift.service'
import type { AttendanceRecordDTO, LeaveKind } from '@agencyos/types'
import { isUniqueViolation } from '../_shared/prisma-errors'

export const attendanceRecordInclude = {
  segments: { orderBy: { startedAt: 'asc' } },
  breaks: { orderBy: { startedAt: 'asc' } },
} satisfies Prisma.AttendanceRecordInclude

type RecordWithRelations = Prisma.AttendanceRecordGetPayload<{
  include: typeof attendanceRecordInclude
}>

// HALF_DAY leave keeps the day check-inable, so self flows need the leave kind
const selfRecordInclude = {
  ...attendanceRecordInclude,
  leaveRequest: { select: { kind: true } },
} satisfies Prisma.AttendanceRecordInclude

type SelfRecordWithRelations = Prisma.AttendanceRecordGetPayload<{
  include: typeof selfRecordInclude
}>

export function todayLocalDate(now: Date = new Date()): Date {
  // shift by the company offset, not server TZ, to match computeLate's day math
  const local = new Date(now.getTime() + COMPANY_TZ_OFFSET_MINUTES * 60_000)
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()))
}

export function toDTO(r: RecordWithRelations | SelfRecordWithRelations): AttendanceRecordDTO {
  const leaveKind: LeaveKind | null = 'leaveRequest' in r ? (r.leaveRequest?.kind ?? null) : null
  const totals = aggregate({
    segments: r.segments.map((s) => ({
      location: s.location,
      startedAt: s.startedAt,
      endedAt: s.endedAt,
    })),
    breaks: r.breaks.map((b) => ({ startedAt: b.startedAt, endedAt: b.endedAt })),
  })
  return {
    id: r.id,
    userId: r.userId,
    date: r.date.toISOString().slice(0, 10),
    status: r.status,
    checkedInAt: r.checkedInAt ? r.checkedInAt.toISOString() : null,
    checkedOutAt: r.checkedOutAt ? r.checkedOutAt.toISOString() : null,
    leaveReason: r.leaveReason,
    leaveNote: r.leaveNote,
    leaveKind,
    note: r.note,
    segments: r.segments.map((s) => ({
      id: s.id,
      location: s.location,
      startedAt: s.startedAt.toISOString(),
      endedAt: s.endedAt ? s.endedAt.toISOString() : null,
    })),
    breaks: r.breaks.map((b) => ({
      id: b.id,
      startedAt: b.startedAt.toISOString(),
      endedAt: b.endedAt ? b.endedAt.toISOString() : null,
    })),
    totals,
    expectedStart: r.expectedStart,
    expectedEnd: r.expectedEnd,
    graceMinutesApplied: r.graceMinutesApplied,
    isLate: r.isLate,
    lateMinutes: r.lateMinutes,
  }
}

export async function getMyToday(userId: string): Promise<AttendanceRecordDTO | null> {
  const date = todayLocalDate()
  const record = await prisma.attendanceRecord.findUnique({
    where: { userId_date: { userId, date } },
    include: selfRecordInclude,
  })
  return record ? toDTO(record) : null
}

export async function getMyByDate(
  userId: string,
  dateStr: string,
): Promise<AttendanceRecordDTO | null> {
  const [y, m, d] = dateStr.split('-').map(Number)
  const date = new Date(Date.UTC(y, m - 1, d))
  const record = await prisma.attendanceRecord.findUnique({
    where: { userId_date: { userId, date } },
    include: selfRecordInclude,
  })
  return record ? toDTO(record) : null
}

export class AttendanceConflictError extends Error {
  constructor(
    public code: string,
    message: string,
  ) {
    super(`${code}: ${message}`)
  }
}

export async function checkIn(
  userId: string,
  location: AttendanceLocation,
): Promise<AttendanceRecordDTO> {
  const date = todayLocalDate()
  const now = new Date()

  const existing = await prisma.attendanceRecord.findUnique({
    where: { userId_date: { userId, date } },
    include: { leaveRequest: { select: { kind: true } } },
  })
  if (existing && existing.status === 'OPEN') {
    throw new AttendanceConflictError('ALREADY_CHECKED_IN', 'You are already checked in today')
  }
  if (existing && existing.leaveRequest?.kind !== 'HALF_DAY') {
    throw new AttendanceConflictError(
      'DAY_ALREADY_CLOSED',
      'Attendance for today is already closed',
    )
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { shift: true },
  })
  if (!user) throw new Error('user not found')

  const approvedShort: { shortStart: string | null; shortEnd: string | null }[] =
    await prisma.leaveRequest.findMany({
      where: {
        userId,
        status: 'APPROVED',
        kind: 'SHORT',
        startDate: date,
      },
      select: { shortStart: true, shortEnd: true },
    })
  const shortLeaveWindows = approvedShort
    .filter((s) => s.shortStart && s.shortEnd)
    .map((s) => ({ start: s.shortStart as string, end: s.shortEnd as string }))

  const { isLate, lateMinutes, snapshot } = computeLate({
    shift: user.shift
      ? {
          startTime: user.shift.startTime,
          endTime: user.shift.endTime,
          graceMinutes: user.shift.graceMinutes,
          workingDays: user.shift.workingDays,
        }
      : null,
    checkInAt: now,
    shortLeaveWindows,
  })

  try {
    const data = {
      userId,
      date,
      status: 'OPEN' as const,
      checkedInAt: now,
      isLate,
      lateMinutes,
      expectedStart: snapshot?.expectedStart ?? null,
      expectedEnd: snapshot?.expectedEnd ?? null,
      graceMinutesApplied: snapshot?.graceMinutesApplied ?? null,
    }
    if (existing) {
      const record = await prisma.attendanceRecord.update({
        where: { id: existing.id },
        data: {
          ...data,
          segments: { create: [{ location, startedAt: now }] },
        },
        include: selfRecordInclude,
      })
      return toDTO(record)
    }
    const record = await prisma.attendanceRecord.create({
      data: {
        ...data,
        segments: { create: [{ location, startedAt: now }] },
      },
      include: selfRecordInclude,
    })
    return toDTO(record)
  } catch (err) {
    if (isUniqueViolation(err)) {
      throw new AttendanceConflictError('ALREADY_CHECKED_IN', 'You are already checked in today')
    }
    throw err
  }
}

export async function startBreak(userId: string): Promise<AttendanceRecordDTO> {
  const date = todayLocalDate()
  const now = new Date()

  return prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const existing = await tx.attendanceRecord.findUnique({
      where: { userId_date: { userId, date } },
      select: { id: true },
    })
    if (!existing) {
      throw new AttendanceConflictError('NOT_ON_DUTY', 'You are not currently checked in')
    }
    await tx.$queryRaw`SELECT id FROM attendance_records WHERE id = ${existing.id} FOR UPDATE`
    const record = await tx.attendanceRecord.findUniqueOrThrow({
      where: { id: existing.id },
      include: selfRecordInclude,
    })
    if (record.status !== 'OPEN') {
      throw new AttendanceConflictError('NOT_ON_DUTY', 'You are not currently checked in')
    }
    const openSegments = record.segments.filter((s) => s.endedAt === null)
    if (openSegments.length === 0) {
      throw new AttendanceConflictError('NOT_ON_DUTY', 'You are already on a break')
    }
    await tx.attendanceSegment.updateMany({
      where: { id: { in: openSegments.map((s) => s.id) } },
      data: { endedAt: now },
    })
    await tx.attendanceBreak.create({
      data: { recordId: record.id, startedAt: now },
    })
    const refreshed = await tx.attendanceRecord.findUniqueOrThrow({
      where: { id: record.id },
      include: selfRecordInclude,
    })
    return toDTO(refreshed)
  })
}

export async function endBreak(
  userId: string,
  location: AttendanceLocation,
): Promise<AttendanceRecordDTO> {
  const date = todayLocalDate()
  const now = new Date()

  return prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const existing = await tx.attendanceRecord.findUnique({
      where: { userId_date: { userId, date } },
      select: { id: true },
    })
    if (!existing) {
      throw new AttendanceConflictError('NOT_ON_BREAK', 'You are not on a break')
    }
    await tx.$queryRaw`SELECT id FROM attendance_records WHERE id = ${existing.id} FOR UPDATE`
    const record = await tx.attendanceRecord.findUniqueOrThrow({
      where: { id: existing.id },
      include: selfRecordInclude,
    })
    if (record.status !== 'OPEN') {
      throw new AttendanceConflictError('NOT_ON_BREAK', 'You are not on a break')
    }
    const openBreaks = record.breaks.filter((b) => b.endedAt === null)
    if (openBreaks.length === 0) {
      throw new AttendanceConflictError('NOT_ON_BREAK', 'You are not on a break')
    }
    await tx.attendanceBreak.updateMany({
      where: { id: { in: openBreaks.map((b) => b.id) } },
      data: { endedAt: now },
    })
    await tx.attendanceSegment.create({
      data: { recordId: record.id, location, startedAt: now },
    })
    const refreshed = await tx.attendanceRecord.findUniqueOrThrow({
      where: { id: record.id },
      include: selfRecordInclude,
    })
    return toDTO(refreshed)
  })
}

export async function checkOut(userId: string): Promise<AttendanceRecordDTO> {
  const date = todayLocalDate()
  const now = new Date()

  return prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const existing = await tx.attendanceRecord.findUnique({
      where: { userId_date: { userId, date } },
      select: { id: true },
    })
    if (!existing) {
      throw new AttendanceConflictError('NOT_CHECKED_IN', 'You are not currently checked in')
    }
    // Lock the row so a concurrent break start/end can't leave an orphaned open row behind.
    await tx.$queryRaw`SELECT id FROM attendance_records WHERE id = ${existing.id} FOR UPDATE`
    const record = await tx.attendanceRecord.findUniqueOrThrow({
      where: { id: existing.id },
      include: selfRecordInclude,
    })
    if (record.status !== 'OPEN') {
      throw new AttendanceConflictError('NOT_CHECKED_IN', 'You are not currently checked in')
    }
    const openSegments = record.segments.filter((s) => s.endedAt === null)
    if (openSegments.length > 0) {
      await tx.attendanceSegment.updateMany({
        where: { id: { in: openSegments.map((s) => s.id) } },
        data: { endedAt: now },
      })
    }
    const openBreaks = record.breaks.filter((b) => b.endedAt === null)
    if (openBreaks.length > 0) {
      await tx.attendanceBreak.updateMany({
        where: { id: { in: openBreaks.map((b) => b.id) } },
        data: { endedAt: now },
      })
    }
    await tx.attendanceRecord.update({
      where: { id: record.id },
      data: { status: 'CLOSED', checkedOutAt: now },
    })
    const refreshed = await tx.attendanceRecord.findUniqueOrThrow({
      where: { id: record.id },
      include: selfRecordInclude,
    })
    return toDTO(refreshed)
  })
}
