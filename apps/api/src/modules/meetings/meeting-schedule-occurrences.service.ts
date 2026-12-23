import type { Prisma } from '@prisma/client'
import { logger } from '../../shared/lib/logger'
import { prisma } from '../../shared/lib/prisma'
import { lockMeetingSchedule, scheduleInclude, toScheduleInfo } from './meeting-schedules.shared'

type GenerateMeetingScheduleOccurrencesArgs = {
  now?: Date
  horizonDays?: number
  scheduleId?: string
}

export function buildOccurrenceKey(input: {
  scheduleId: string
  localDate: string
  startTimeLocal: string
}): string {
  return `${input.scheduleId}:${input.localDate}:${input.startTimeLocal}`
}

export function dateRange(startDate: string, endDate: string): string[] {
  const result: string[] = []
  const current = new Date(`${startDate}T00:00:00.000Z`)
  const end = new Date(`${endDate}T00:00:00.000Z`)
  while (current.getTime() <= end.getTime()) {
    result.push(current.toISOString().slice(0, 10))
    current.setUTCDate(current.getUTCDate() + 1)
  }
  return result
}

function weekdayFromLocalDate(localDate: string): number {
  return new Date(`${localDate}T00:00:00.000Z`).getUTCDay()
}

export function shouldGenerateOnDate(input: {
  localDate: string
  schedule: { startDate: string; endDate: string | null; workingDays: number[] }
  skippedDates: Set<string>
}): boolean {
  if (input.localDate < input.schedule.startDate) return false
  if (input.schedule.endDate && input.localDate > input.schedule.endDate) return false
  if (!input.schedule.workingDays.includes(weekdayFromLocalDate(input.localDate))) return false
  return !input.skippedDates.has(input.localDate)
}

function tzOffsetMs(instant: Date, timezone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(instant)
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value)
  const asIfUtc = Date.UTC(
    get('year'),
    get('month') - 1,
    get('day'),
    get('hour'),
    get('minute'),
    get('second'),
  )
  return asIfUtc - instant.getTime()
}

export function localDateTimeToUtc(localDate: string, localTime: string, timezone: string): Date {
  const [year, month, day] = localDate.split('-').map(Number)
  const [hour, minute] = localTime.split(':').map(Number)
  const guess = new Date(Date.UTC(year, month - 1, day, hour, minute, 0, 0))
  const offsetMs = tzOffsetMs(guess, timezone)
  const candidate = new Date(guess.getTime() - offsetMs)
  const candidateOffsetMs = tzOffsetMs(candidate, timezone)
  if (candidateOffsetMs === offsetMs) return candidate
  return new Date(guess.getTime() - candidateOffsetMs)
}

function localDateInTimezone(date: Date, timezone: string): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? ''
  return `${get('year')}-${get('month')}-${get('day')}`
}

function addDaysToLocalDate(localDate: string, days: number): string {
  const date = new Date(`${localDate}T00:00:00.000Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

function generatedOccurrenceData(input: {
  schedule: ReturnType<typeof toScheduleInfo>
  localDate: string
  startTime: Date
  endTime: Date
  scheduleOccurrenceKey: string
}) {
  return {
    title: input.schedule.title,
    startTime: input.startTime,
    endTime: input.endTime,
    meetingType: input.schedule.meetingType,
    scheduleOccurrenceDate: input.localDate,
    scheduleOccurrenceKey: input.scheduleOccurrenceKey,
    sessionLabel: input.schedule.sessionLabel,
    huddleConversationId: input.schedule.conversationId,
  }
}

async function reconcileGeneratedMeetingAttendees(
  tx: Prisma.TransactionClient,
  meetingId: string,
  participantIds: string[],
) {
  await tx.meetingAttendee.deleteMany({
    where: { meetingId, userId: { not: null } },
  })
  if (participantIds.length === 0) return
  await tx.meetingAttendee.createMany({
    data: participantIds.map((userId) => ({ meetingId, userId })),
    skipDuplicates: true,
  })
}

export async function generateMeetingScheduleOccurrences(
  args: GenerateMeetingScheduleOccurrencesArgs = {},
): Promise<{ created: number; restored: number; updated: number; skipped: number }> {
  const now = args.now ?? new Date()
  const horizonDays = args.horizonDays ?? 14
  const where: Prisma.MeetingScheduleWhereInput = { deletedAt: null, isActive: true }
  if (args.scheduleId) where.id = args.scheduleId

  const schedules = await prisma.meetingSchedule.findMany({ where, select: { id: true } })
  let created = 0
  let restored = 0
  let updated = 0
  let skipped = 0

  for (const { id } of schedules) {
    await prisma.$transaction(
      async (tx: Prisma.TransactionClient) => {
        if (!(await lockMeetingSchedule(tx, id))) return
        const raw = await tx.meetingSchedule.findFirst({
          where: { ...where, id },
          include: scheduleInclude,
        })
        if (!raw) return
        const schedule = toScheduleInfo(raw)
        let today: string
        try {
          today = localDateInTimezone(now, schedule.timezone)
        } catch (err) {
          logger.error(
            { err, scheduleId: id, timezone: schedule.timezone },
            'meeting schedule occurrence generation: failed to compute window, skipping schedule',
          )
          return
        }
        const horizon = addDaysToLocalDate(today, horizonDays)
        const globalExceptions = await tx.meetingScheduleException.findMany({
          where: { scheduleId: null, date: { gte: today, lte: horizon } },
          select: { date: true },
        })
        const skippedDates = new Set(
          [...raw.exceptions, ...globalExceptions].map(({ date }) => date),
        )
        const participantIds = raw.participants.map((participant) => participant.userId)
        const validOccurrenceKeys = new Set<string>()

        const occurrenceCandidates: Array<{
          startTime: Date
          scheduleOccurrenceKey: string
          occurrenceData: ReturnType<typeof generatedOccurrenceData>
        }> = []

        for (const localDate of dateRange(today, horizon)) {
          if (!shouldGenerateOnDate({ localDate, schedule, skippedDates })) {
            skipped += 1
            continue
          }

          const startTime = localDateTimeToUtc(
            localDate,
            schedule.startTimeLocal,
            schedule.timezone,
          )
          const endTime = new Date(startTime.getTime() + schedule.durationMinutes * 60_000)
          const scheduleOccurrenceKey = buildOccurrenceKey({
            scheduleId: schedule.id,
            localDate,
            startTimeLocal: schedule.startTimeLocal,
          })
          validOccurrenceKeys.add(scheduleOccurrenceKey)
          occurrenceCandidates.push({
            startTime,
            scheduleOccurrenceKey,
            occurrenceData: generatedOccurrenceData({
              schedule,
              localDate,
              startTime,
              endTime,
              scheduleOccurrenceKey,
            }),
          })
        }

        const existingMeetings =
          occurrenceCandidates.length > 0
            ? await tx.meeting.findMany({
                where: {
                  scheduleOccurrenceKey: {
                    in: occurrenceCandidates.map((candidate) => candidate.scheduleOccurrenceKey),
                  },
                },
              })
            : []
        const existingByOccurrenceKey = new Map<string, (typeof existingMeetings)[number]>(
          existingMeetings.map((meeting: (typeof existingMeetings)[number]) => [
            meeting.scheduleOccurrenceKey!,
            meeting,
          ]),
        )

        for (const { startTime, scheduleOccurrenceKey, occurrenceData } of occurrenceCandidates) {
          const existing = existingByOccurrenceKey.get(scheduleOccurrenceKey)
          if (existing) {
            if (existing.deletedAt && existing.startTime > now && !existing.recordingStorageKey) {
              const result = await tx.meeting.updateMany({
                where: {
                  id: existing.id,
                  startTime: { gt: now },
                  actualStartTime: null,
                  recordingStorageKey: null,
                  deletedAt: { not: null },
                  huddle: null,
                },
                data: { ...occurrenceData, deletedAt: null },
              })
              if (result.count > 0) {
                await reconcileGeneratedMeetingAttendees(tx, existing.id, participantIds)
                restored += 1
              }
            } else if (existing.startTime > now && !existing.recordingStorageKey) {
              const result = await tx.meeting.updateMany({
                where: {
                  id: existing.id,
                  startTime: { gt: now },
                  actualStartTime: null,
                  recordingStorageKey: null,
                  deletedAt: null,
                  huddle: null,
                },
                data: occurrenceData,
              })
              if (result.count > 0) {
                await reconcileGeneratedMeetingAttendees(tx, existing.id, participantIds)
                updated += 1
              }
            }
            continue
          }
          if (startTime <= now) {
            skipped += 1
            continue
          }

          await tx.meeting.create({
            data: {
              platform: 'OTHER',
              createdById: schedule.createdById,
              scheduleId: schedule.id,
              ...occurrenceData,
              attendees: {
                create: participantIds.map((userId) => ({ userId })),
              },
            },
          })
          created += 1
        }

        const staleOccurrences = await tx.meeting.findMany({
          where: {
            scheduleId: schedule.id,
            scheduleOccurrenceKey: { not: null, notIn: [...validOccurrenceKeys] },
            scheduleOccurrenceDate: { gte: today, lte: horizon },
            startTime: { gt: now },
            actualStartTime: null,
            recordingStorageKey: null,
            deletedAt: null,
            huddle: null,
          },
          select: { id: true },
        })
        const staleIds = staleOccurrences.map((meeting: { id: string }) => meeting.id)
        if (staleIds.length > 0) {
          await tx.meeting.updateMany({
            where: {
              id: { in: staleIds },
              scheduleId: schedule.id,
              scheduleOccurrenceKey: { not: null },
              scheduleOccurrenceDate: { gte: today, lte: horizon },
              startTime: { gt: now },
              actualStartTime: null,
              recordingStorageKey: null,
              deletedAt: null,
              huddle: null,
            },
            data: { deletedAt: new Date() },
          })
        }
      },
      { timeout: 30_000 },
    )
  }

  return { created, restored, updated, skipped }
}
