import { EntityType } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { getIO } from '../../shared/socket'
import { logger } from '../../shared/lib/logger'
import { dispatch } from '../notifications/notification-dispatcher'
import { generateMeetingScheduleOccurrences } from '../meetings/meeting-schedules.service'
import { startScheduledMeetingHuddleRing } from '../meetings/scheduled-huddle.service'
import { isCallsEnabled } from '../calls/calls.livekit-client'

export async function processMeetingScheduleGeneration() {
  const result = await generateMeetingScheduleOccurrences()
  if (result.created > 0 || result.restored > 0 || result.updated > 0) {
    logger.info({ result }, 'meeting schedule occurrences generated')
  }
  return result
}

export async function processMeetingStartNotifications(
  now = new Date(),
): Promise<{ notified: number; checked: number }> {
  const windowStart = new Date(now.getTime() - 60_000)
  const windowEnd = new Date(now.getTime() + 60_000)
  const meetings = await prisma.meeting.findMany({
    where: {
      deletedAt: null,
      scheduleOccurrenceKey: { not: null },
      startTime: { gte: windowStart, lte: windowEnd },
    },
    select: {
      id: true,
      title: true,
      scheduleOccurrenceKey: true,
      createdById: true,
      attendees: { select: { userId: true }, where: { userId: { not: null } } },
    },
  })

  let notified = 0
  for (const meeting of meetings) {
    if (isCallsEnabled) {
      const ring = await startScheduledMeetingHuddleRing({ meetingId: meeting.id, now })
      notified += ring.ringed
      continue
    }

    const recipientIds = [
      ...new Set([
        meeting.createdById,
        ...meeting.attendees
          .map((attendee: { userId: string | null }) => attendee.userId)
          .filter(Boolean),
      ]),
    ] as string[]

    if (recipientIds.length === 0) continue
    await dispatch(getIO(), {
      recipientIds,
      type: 'MEETING_REMINDER',
      persist: true,
      dedup: { entityType: EntityType.MEETING, entityId: `${meeting.id}:start` },
      payload: {
        title: `${meeting.title} is starting`,
        body: 'Join the scheduled AgencyOS huddle',
        tag: `meeting-start:${meeting.id}`,
        projectId: null,
        meetingId: meeting.id,
      },
    })
    notified += recipientIds.length
  }

  return { notified, checked: meetings.length }
}
