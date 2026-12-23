import type { Prisma } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { getEditableSchedule, lockMeetingSchedule } from './meeting-schedules.shared'

export interface ScheduleExceptionInput {
  date: string
  reason: string
}

export async function createScheduleException(args: {
  scheduleId: string
  input: ScheduleExceptionInput
  userId: string
  role: string
}) {
  const existing = await getEditableSchedule({
    id: args.scheduleId,
    userId: args.userId,
    role: args.role,
  })
  if (!existing) return null
  return prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    if (!(await lockMeetingSchedule(tx, args.scheduleId))) return null
    const date = args.input.date
    const exception = await tx.meetingScheduleException.upsert({
      where: { scheduleId_date: { scheduleId: args.scheduleId, date } },
      update: {},
      create: {
        scheduleId: args.scheduleId,
        date,
        reason: args.input.reason.trim(),
        createdById: args.userId,
      },
    })
    const now = new Date()
    await tx.meeting.updateMany({
      where: {
        scheduleId: args.scheduleId,
        scheduleOccurrenceDate: date,
        startTime: { gt: now },
        actualStartTime: null,
        recordingStorageKey: null,
        deletedAt: null,
        huddle: null,
      },
      data: { deletedAt: now },
    })
    return exception
  })
}

export async function deleteScheduleException(args: {
  scheduleId: string
  exceptionId: string
  userId: string
  role: string
}) {
  const existing = await getEditableSchedule({
    id: args.scheduleId,
    userId: args.userId,
    role: args.role,
  })
  if (!existing) return false
  const result = await prisma.meetingScheduleException.deleteMany({
    where: { id: args.exceptionId, scheduleId: args.scheduleId },
  })
  return result.count > 0
}

function monthBounds(month: string): { gte: string; lt: string } {
  const [yearText, monthText] = month.split('-')
  const year = Number(yearText)
  const monthIndex = Number(monthText) - 1
  const next = new Date(Date.UTC(year, monthIndex + 1, 1))
  return {
    gte: `${yearText}-${monthText}-01`,
    lt: next.toISOString().slice(0, 10),
  }
}

export async function listScheduleExceptions(args: {
  month: string
  userId: string
  role: string
}) {
  const date = monthBounds(args.month)
  const where: Prisma.MeetingScheduleExceptionWhereInput = { date }
  if (args.role !== 'OWNER') {
    where.OR = [{ scheduleId: null }, { schedule: { createdById: args.userId, deletedAt: null } }]
  }
  return prisma.meetingScheduleException.findMany({
    where,
    orderBy: [{ date: 'asc' }, { createdAt: 'asc' }],
  })
}

export async function createGlobalException(args: {
  input: ScheduleExceptionInput
  createdById: string
}) {
  const exception = await prisma.meetingScheduleException.create({
    data: {
      scheduleId: null,
      date: args.input.date,
      reason: args.input.reason.trim(),
      createdById: args.createdById,
    },
  })
  await prisma.meeting.updateMany({
    where: {
      scheduleOccurrenceDate: args.input.date,
      startTime: { gt: new Date() },
      recordingStorageKey: null,
      deletedAt: null,
      huddle: null,
    },
    data: { deletedAt: new Date() },
  })
  return exception
}

export async function deleteGlobalException(exceptionId: string) {
  const result = await prisma.meetingScheduleException.deleteMany({
    where: { id: exceptionId, scheduleId: null },
  })
  return result.count > 0
}
