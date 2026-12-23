import { EntityType } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { logger } from '../../shared/lib/logger'
import { getIO } from '../../shared/socket'
import { dispatch } from '../notifications/notification-dispatcher'
import { currentPolicy } from '../../shared/lib/policy'

const MINUTE_MS = 60_000

export async function processMeetingReminders(): Promise<{ created: number; skipped: number }> {
  const now = new Date()
  const windowEnd = new Date(now.getTime() + currentPolicy().meetingReminderMinutes * MINUTE_MS)

  const meetings = await prisma.meeting.findMany({
    where: {
      deletedAt: null,
      startTime: { gt: now, lte: windowEnd },
    },
    select: {
      id: true,
      title: true,
      startTime: true,
      attendees: {
        select: { userId: true },
        where: { userId: { not: null } },
      },
      createdById: true,
    },
  })

  let processed = 0
  let skipped = 0

  for (const meeting of meetings) {
    const userIds = new Set<string>()
    if (meeting.createdById) userIds.add(meeting.createdById)
    for (const a of meeting.attendees) {
      if (a.userId) userIds.add(a.userId)
    }
    const recipientIds = [...userIds]
    if (recipientIds.length === 0) continue

    const minutesUntilStart = Math.ceil((meeting.startTime.getTime() - now.getTime()) / MINUTE_MS)
    try {
      await dispatch(getIO(), {
        recipientIds,
        type: 'MEETING_REMINDER',
        persist: true,
        dedup: { entityType: EntityType.MEETING, entityId: meeting.id },
        payload: {
          title: `Meeting in ${minutesUntilStart} min`,
          body: meeting.title,
          tag: `meeting:${meeting.id}`,
          projectId: null,
          meetingId: meeting.id,
        },
      })
      processed += recipientIds.length
    } catch (err) {
      logger.error({ err, meetingId: meeting.id }, 'meeting reminder dispatch failed')
      skipped += recipientIds.length
    }
  }

  logger.info(
    { processed, skipped, meetingsChecked: meetings.length },
    'Meeting reminders processed',
  )
  return { created: processed, skipped }
}
