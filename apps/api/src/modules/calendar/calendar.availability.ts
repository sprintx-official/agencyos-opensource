import { CalendarEventType } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'

interface BusyBlock {
  start: string
  end: string
}

interface Interval {
  start: number
  end: number
}

export function mergeIntervals(intervals: Interval[]): Interval[] {
  const sorted = [...intervals].filter((i) => i.end > i.start).sort((a, b) => a.start - b.start)
  const merged: Interval[] = []
  for (const interval of sorted) {
    const last = merged[merged.length - 1]
    if (last && interval.start <= last.end) {
      last.end = Math.max(last.end, interval.end)
      continue
    }
    merged.push({ ...interval })
  }
  return merged
}

export async function getBusyBlocks(
  userIds: string[],
  start: Date,
  end: Date,
): Promise<Record<string, BusyBlock[]>> {
  const overlapsWindow = {
    OR: [
      { startTime: { gte: start, lte: end } },
      { endTime: { gte: start, lte: end } },
      { startTime: { lte: start }, endTime: { gte: end } },
    ],
  }
  const meetingParticipant = {
    OR: [{ createdById: { in: userIds } }, { attendees: { some: { userId: { in: userIds } } } }],
  }
  const eventParticipant = {
    OR: [{ createdById: { in: userIds } }, { assignees: { some: { userId: { in: userIds } } } }],
  }

  const [meetings, events, interviews] = await Promise.all([
    prisma.meeting.findMany({
      where: { deletedAt: null, AND: [overlapsWindow, meetingParticipant] },
      select: {
        startTime: true,
        endTime: true,
        createdById: true,
        attendees: { select: { userId: true } },
      },
    }),
    prisma.calendarEvent.findMany({
      where: {
        deletedAt: null,
        type: CalendarEventType.TIME_BLOCK,
        AND: [overlapsWindow, eventParticipant],
      },
      select: {
        startTime: true,
        endTime: true,
        createdById: true,
        assignees: { select: { userId: true } },
      },
    }),
    prisma.interview.findMany({
      where: {
        deletedAt: null,
        status: { not: 'CANCELLED' },
        interviewerId: { in: userIds },
        scheduledAt: { gte: new Date(start.getTime() - 24 * 60 * 60 * 1000), lte: end },
      },
      select: { scheduledAt: true, durationMinutes: true, interviewerId: true },
    }),
  ])

  const wanted = new Set(userIds)
  const byUser = new Map<string, Interval[]>(userIds.map((id) => [id, []]))

  function add(userId: string, from: Date, to: Date) {
    if (!wanted.has(userId)) return
    const clampedStart = Math.max(from.getTime(), start.getTime())
    const clampedEnd = Math.min(to.getTime(), end.getTime())
    if (clampedEnd <= clampedStart) return
    byUser.get(userId)!.push({ start: clampedStart, end: clampedEnd })
  }

  for (const meeting of meetings) {
    const participants = new Set([
      meeting.createdById,
      ...meeting.attendees.map((a: { userId: string }) => a.userId),
    ])
    for (const userId of participants) add(userId, meeting.startTime, meeting.endTime)
  }

  for (const event of events) {
    const participants = new Set([
      event.createdById,
      ...event.assignees.map((a: { userId: string }) => a.userId),
    ])
    for (const userId of participants) add(userId, event.startTime, event.endTime)
  }

  for (const interview of interviews) {
    const from = interview.scheduledAt
    const to = new Date(from.getTime() + interview.durationMinutes * 60 * 1000)
    add(interview.interviewerId, from, to)
  }

  const result: Record<string, BusyBlock[]> = {}
  for (const [userId, intervals] of byUser) {
    result[userId] = mergeIntervals(intervals).map((i) => ({
      start: new Date(i.start).toISOString(),
      end: new Date(i.end).toISOString(),
    }))
  }
  return result
}
