import { Prisma, type AttendanceLocation, type AttendanceLeaveReason } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { attendanceRecordInclude, toDTO, AttendanceConflictError } from './attendance.service'
import {
  logEdit,
  assertOrder,
  parseLocalDate,
  isFutureDate,
  assertWithinLocalDay,
  recomputeLateForCheckIn,
  clearLeaveRecord,
} from './attendance.hr.helpers'
import type { AttendanceRecordDTO } from '@agencyos/types'
import { policyOn } from '../../shared/lib/policy'
import { isUniqueViolation } from '../_shared/prisma-errors'

export async function setCheckoutTime(
  actorId: string,
  recordId: string,
  checkedOutAt: Date,
  note: string | null,
): Promise<AttendanceRecordDTO> {
  return prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const before = await tx.attendanceRecord.findUnique({
      where: { id: recordId },
      include: attendanceRecordInclude,
    })
    if (!before) throw new AttendanceConflictError('NOT_FOUND', 'Record not found')
    if (before.status === 'NO_SHOW') {
      throw new AttendanceConflictError(
        'IS_NO_SHOW',
        'Cannot set checkout on a NO_SHOW record — clear NO_SHOW first',
      )
    }
    if (before.status === 'ON_LEAVE') {
      throw new AttendanceConflictError(
        'IS_ON_LEAVE',
        'Cannot set checkout on an ON_LEAVE record — clear leave first',
      )
    }
    if (before.checkedInAt) assertOrder(before.checkedInAt, checkedOutAt)

    const openSeg = before.segments.find((s) => s.endedAt === null)
    if (openSeg) {
      assertOrder(openSeg.startedAt, checkedOutAt)
      await tx.attendanceSegment.update({
        where: { id: openSeg.id },
        data: { endedAt: checkedOutAt },
      })
    }
    const openBreak = before.breaks.find((b) => b.endedAt === null)
    if (openBreak) {
      assertOrder(openBreak.startedAt, checkedOutAt)
      await tx.attendanceBreak.update({
        where: { id: openBreak.id },
        data: { endedAt: checkedOutAt },
      })
    }
    await tx.attendanceRecord.update({
      where: { id: recordId },
      data: { status: 'CLOSED', checkedOutAt, note },
    })
    const after = await tx.attendanceRecord.findUniqueOrThrow({
      where: { id: recordId },
      include: attendanceRecordInclude,
    })
    await logEdit(tx, actorId, before.userId, recordId, 'Set attendance checkout time', {
      before: { status: before.status, checkedOutAt: before.checkedOutAt },
      after: { status: after.status, checkedOutAt: after.checkedOutAt, note },
    })
    return toDTO(after)
  })
}

export async function patchSegment(
  actorId: string,
  recordId: string,
  segmentId: string,
  data: { location?: AttendanceLocation; startedAt?: Date; endedAt?: Date | null },
): Promise<AttendanceRecordDTO> {
  return prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const seg = await tx.attendanceSegment.findUnique({ where: { id: segmentId } })
    if (!seg || seg.recordId !== recordId) {
      throw new AttendanceConflictError('NOT_FOUND', 'Segment not found')
    }
    const nextStart = data.startedAt ?? seg.startedAt
    const nextEnd = data.endedAt === undefined ? seg.endedAt : data.endedAt
    assertOrder(nextStart, nextEnd)

    await tx.attendanceSegment.update({
      where: { id: segmentId },
      data,
    })

    const allSegments = await tx.attendanceSegment.findMany({
      where: { recordId },
      orderBy: { startedAt: 'asc' },
      take: 1,
    })
    const earliestStart = allSegments[0]?.startedAt ?? null
    if (earliestStart) {
      await recomputeLateForCheckIn(tx, recordId, earliestStart)
    }

    const after = await tx.attendanceRecord.findUniqueOrThrow({
      where: { id: recordId },
      include: attendanceRecordInclude,
    })
    await logEdit(tx, actorId, after.userId, recordId, 'Edited attendance segment', {
      segmentId,
      before: seg,
      after: data,
    })
    return toDTO(after)
  })
}

export async function createBreak(
  actorId: string,
  recordId: string,
  data: { startedAt: Date; endedAt: Date },
): Promise<AttendanceRecordDTO> {
  return prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const record = await tx.attendanceRecord.findUnique({
      where: { id: recordId },
      include: attendanceRecordInclude,
    })
    if (!record) throw new AttendanceConflictError('NOT_FOUND', 'Record not found')
    if (record.status === 'NO_SHOW' || record.status === 'ON_LEAVE') {
      throw new AttendanceConflictError(
        'INVALID_STATUS',
        'Cannot add a break to a no-show or on-leave record',
      )
    }
    assertOrder(data.startedAt, data.endedAt)

    if (record.checkedInAt && data.startedAt.getTime() < record.checkedInAt.getTime()) {
      throw new AttendanceConflictError(
        'INVALID_TIME_RANGE',
        'Break cannot start before check-in time',
      )
    }
    if (record.checkedOutAt && data.endedAt.getTime() > record.checkedOutAt.getTime()) {
      throw new AttendanceConflictError(
        'INVALID_TIME_RANGE',
        'Break cannot end after check-out time',
      )
    }

    const created = await tx.attendanceBreak.create({
      data: {
        recordId,
        startedAt: data.startedAt,
        endedAt: data.endedAt,
      },
    })
    const after = await tx.attendanceRecord.findUniqueOrThrow({
      where: { id: recordId },
      include: attendanceRecordInclude,
    })
    await logEdit(tx, actorId, record.userId, recordId, 'Added attendance break', {
      breakId: created.id,
      startedAt: data.startedAt,
      endedAt: data.endedAt,
    })
    return toDTO(after)
  })
}

export async function patchBreak(
  actorId: string,
  recordId: string,
  breakId: string,
  data: { startedAt?: Date; endedAt?: Date | null },
): Promise<AttendanceRecordDTO> {
  return prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const br = await tx.attendanceBreak.findUnique({ where: { id: breakId } })
    if (!br || br.recordId !== recordId) {
      throw new AttendanceConflictError('NOT_FOUND', 'Break not found')
    }
    const nextStart = data.startedAt ?? br.startedAt
    const nextEnd = data.endedAt === undefined ? br.endedAt : data.endedAt
    assertOrder(nextStart, nextEnd)

    await tx.attendanceBreak.update({ where: { id: breakId }, data })
    const after = await tx.attendanceRecord.findUniqueOrThrow({
      where: { id: recordId },
      include: attendanceRecordInclude,
    })
    await logEdit(tx, actorId, after.userId, recordId, 'Edited attendance break', {
      breakId,
      before: br,
      after: data,
    })
    return toDTO(after)
  })
}

export async function markNoShow(actorId: string, recordId: string): Promise<AttendanceRecordDTO> {
  return prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const before = await tx.attendanceRecord.findUnique({ where: { id: recordId } })
    if (!before) throw new AttendanceConflictError('NOT_FOUND', 'Record not found')
    if (before.status === 'CLOSED') {
      throw new AttendanceConflictError(
        'ALREADY_CLOSED',
        'Cannot mark a closed attendance record as no-show',
      )
    }
    if (before.status === 'NO_SHOW') {
      throw new AttendanceConflictError('ALREADY_NO_SHOW', 'Record is already marked as no-show')
    }
    if (before.status === 'ON_LEAVE') {
      throw new AttendanceConflictError(
        'IS_ON_LEAVE',
        'Cannot mark an ON_LEAVE record as no-show — clear leave first',
      )
    }
    await tx.attendanceSegment.deleteMany({ where: { recordId } })
    await tx.attendanceBreak.deleteMany({ where: { recordId } })
    await tx.attendanceRecord.update({
      where: { id: recordId },
      data: { status: 'NO_SHOW', checkedOutAt: null },
    })
    const after = await tx.attendanceRecord.findUniqueOrThrow({
      where: { id: recordId },
      include: attendanceRecordInclude,
    })
    await logEdit(tx, actorId, before.userId, recordId, 'Marked attendance as no-show', { before })
    return toDTO(after)
  })
}

export async function markLeave(
  actorId: string,
  input: {
    userId: string
    date: string
    reason: AttendanceLeaveReason
    note?: string | null
  },
): Promise<AttendanceRecordDTO> {
  const date = parseLocalDate(input.date)
  const note = input.note ?? null
  if (!policyOn(date).enabledLeaveTypes.includes(input.reason)) {
    throw new AttendanceConflictError('TYPE_DISABLED', 'This leave type is not available')
  }

  return prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const existing = await tx.attendanceRecord.findUnique({
      where: { userId_date: { userId: input.userId, date } },
    })

    if (existing && existing.status === 'OPEN') {
      throw new AttendanceConflictError(
        'OPEN_DAY',
        'Cannot mark an active check-in as leave; ask the user to check out first',
      )
    }

    let recordId: string
    if (!existing) {
      const created = await tx.attendanceRecord.create({
        data: {
          userId: input.userId,
          date,
          status: 'ON_LEAVE',
          checkedInAt: null,
          checkedOutAt: null,
          leaveReason: input.reason,
          leaveNote: note,
        },
      })
      recordId = created.id
    } else if (existing.status === 'ON_LEAVE') {
      await tx.attendanceRecord.update({
        where: { id: existing.id },
        data: {
          leaveReason: input.reason,
          leaveNote: note,
        },
      })
      recordId = existing.id
    } else {
      await tx.attendanceSegment.deleteMany({ where: { recordId: existing.id } })
      await tx.attendanceBreak.deleteMany({ where: { recordId: existing.id } })
      await tx.attendanceRecord.update({
        where: { id: existing.id },
        data: {
          status: 'ON_LEAVE',
          checkedInAt: null,
          checkedOutAt: null,
          leaveReason: input.reason,
          leaveNote: note,
        },
      })
      recordId = existing.id
    }

    const after = await tx.attendanceRecord.findUniqueOrThrow({
      where: { id: recordId },
      include: attendanceRecordInclude,
    })
    await logEdit(tx, actorId, input.userId, recordId, 'Marked attendance as leave', {
      reason: input.reason,
      note,
      previousStatus: existing?.status ?? null,
    })
    return toDTO(after)
  })
}

export async function clearLeave(actorId: string, recordId: string): Promise<void> {
  await prisma.$transaction((tx: Prisma.TransactionClient) =>
    clearLeaveRecord(tx, actorId, recordId),
  )
}

export async function createAttendanceRecord(
  actorId: string,
  input: {
    userId: string
    date: string
    checkedInAt: string
    checkedOutAt?: string | null
    location: AttendanceLocation
  },
): Promise<AttendanceRecordDTO> {
  if (isFutureDate(input.date)) {
    throw new AttendanceConflictError('FUTURE_DATE', 'Cannot create attendance for a future date')
  }

  const checkedInAt = new Date(input.checkedInAt)
  const checkedOutAt =
    input.checkedOutAt === undefined || input.checkedOutAt === null
      ? null
      : new Date(input.checkedOutAt)
  assertOrder(checkedInAt, checkedOutAt)
  const date = parseLocalDate(input.date)
  assertWithinLocalDay(date, checkedInAt, checkedOutAt)

  return prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const target = await tx.user.findFirst({
      where: { id: input.userId, deletedAt: null },
      select: { id: true },
    })
    if (!target) {
      throw new AttendanceConflictError('NOT_FOUND', 'User not found')
    }

    const existing = await tx.attendanceRecord.findUnique({
      where: { userId_date: { userId: input.userId, date } },
      select: { id: true },
    })
    if (existing) {
      throw new AttendanceConflictError('ALREADY_EXISTS', 'Record already exists for that day')
    }

    let created
    try {
      created = await tx.attendanceRecord.create({
        data: {
          userId: input.userId,
          date,
          status: checkedOutAt ? 'CLOSED' : 'OPEN',
          checkedInAt,
          checkedOutAt,
          segments: {
            create: {
              startedAt: checkedInAt,
              endedAt: checkedOutAt,
              location: input.location,
            },
          },
        },
        include: attendanceRecordInclude,
      })
    } catch (err) {
      if (isUniqueViolation(err)) {
        throw new AttendanceConflictError('ALREADY_EXISTS', 'Record already exists for that day')
      }
      throw err
    }

    await logEdit(
      tx,
      actorId,
      input.userId,
      created.id,
      'Created attendance record',
      {
        created: true,
        date: input.date,
        checkedInAt: input.checkedInAt,
        checkedOutAt: input.checkedOutAt ?? null,
        location: input.location,
      },
      'CREATED',
    )

    return toDTO(created)
  })
}
