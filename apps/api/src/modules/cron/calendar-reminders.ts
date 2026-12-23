import { CalendarEventType, EntityType } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { logger } from '../../shared/lib/logger'
import { getIO } from '../../shared/socket'
import { dispatch } from '../notifications/notification-dispatcher'

export async function processCalendarReminders(): Promise<{ notified: number; checked: number }> {
  const now = new Date()

  const events = await prisma.calendarEvent.findMany({
    where: {
      deletedAt: null,
      type: CalendarEventType.REMINDER,
      startTime: { lte: now },
      assignees: { some: { reminderNotifiedAt: null } },
    },
    select: {
      id: true,
      title: true,
      startTime: true,
      assignees: {
        where: { reminderNotifiedAt: null },
        select: { userId: true },
      },
      sourceMessage: {
        select: {
          id: true,
          content: true,
          conversationId: true,
          parentMessageId: true,
          conversation: { select: { type: true, projectId: true } },
        },
      },
    },
  })

  if (events.length === 0) {
    return { notified: 0, checked: 0 }
  }

  const io = getIO()

  const outcomes = await Promise.all(
    events.map(async (event: (typeof events)[number]) => {
      const recipientIds = event.assignees.map((a: { userId: string }) => a.userId)
      if (recipientIds.length === 0) return 0
      try {
        const message = event.sourceMessage
        const payload = message
          ? {
              title: 'Reminder',
              body: message.content.substring(0, 200),
              tag: `calendar:${event.id}`,
              conversationId: message.conversationId,
              conversationType: message.conversation.type,
              messageId: message.id,
              ...(message.parentMessageId ? { parentMessageId: message.parentMessageId } : {}),
              projectId: message.conversation.projectId,
            }
          : {
              title: 'Reminder',
              body: event.title.substring(0, 200),
              tag: `calendar:${event.id}`,
              projectId: null,
            }
        await dispatch(io, {
          recipientIds,
          type: 'CALENDAR_REMINDER',
          persist: true,
          dedup: {
            entityType: EntityType.CALENDAR_EVENT,
            entityId: `${event.id}:${event.startTime.toISOString()}`,
          },
          payload,
        })
        const entityId = `${event.id}:${event.startTime.toISOString()}`
        const persisted = await prisma.notification.findMany({
          where: {
            userId: { in: recipientIds },
            type: 'CALENDAR_REMINDER',
            entityType: EntityType.CALENDAR_EVENT,
            entityId,
          },
          select: { userId: true },
        })
        const persistedRecipientIds = persisted.map(({ userId }: { userId: string }) => userId)
        if (persistedRecipientIds.length === 0) return 0

        const marked = await prisma.calendarEventAssignee.updateMany({
          where: {
            calendarEventId: event.id,
            userId: { in: persistedRecipientIds },
            reminderNotifiedAt: null,
          },
          data: { reminderNotifiedAt: now },
        })
        return marked.count
      } catch (err) {
        logger.error({ err, calendarEventId: event.id }, 'calendar reminder dispatch failed')
        return 0
      }
    }),
  )

  const notified = outcomes.reduce((sum: number, n: number) => sum + n, 0)
  logger.info({ notified, checked: events.length }, 'Calendar reminders processed')
  return { notified, checked: events.length }
}
