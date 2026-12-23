import { CalendarEventType, type User } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { checkConversationAccess } from '../../shared/lib/conversation-access'
import { eventDetailInclude, normalizeCalendarEvent } from './calendar.assignees'

type MessageReminderErrorCode = 'NOT_FOUND' | 'FORBIDDEN' | 'VALIDATION_ERROR'

export class MessageReminderError extends Error {
  constructor(
    readonly code: MessageReminderErrorCode,
    message: string,
    readonly status: 400 | 403 | 404,
  ) {
    super(message)
    this.name = 'MessageReminderError'
  }
}

interface CreateMessageReminderInput {
  userId: string
  role: string
  messageId: string
  remindAt: string
  assigneeIds: string[]
}

export async function createMessageReminder(input: CreateMessageReminderInput) {
  const startTime = new Date(input.remindAt)
  if (Number.isNaN(startTime.getTime()) || startTime.getTime() <= Date.now()) {
    throw new MessageReminderError('VALIDATION_ERROR', 'Reminder time must be in the future', 400)
  }

  const assigneeIds = [...new Set(input.assigneeIds)]
  if (assigneeIds.length === 0) {
    throw new MessageReminderError('VALIDATION_ERROR', 'Select at least one assignee', 400)
  }

  const message = await prisma.message.findFirst({
    where: { id: input.messageId, deletedAt: null },
    select: { id: true, conversationId: true },
  })
  if (!message) throw new MessageReminderError('NOT_FOUND', 'Message not found', 404)

  const callerAccess = await checkConversationAccess(
    input.userId,
    input.role,
    message.conversationId,
    'read',
  )
  if (!callerAccess.ok) {
    throw new MessageReminderError('FORBIDDEN', 'You do not have access to this message', 403)
  }

  const assignees = await prisma.user.findMany({
    where: {
      id: { in: assigneeIds },
      deletedAt: null,
      status: 'ACTIVE',
      role: { not: 'CLIENT' },
    },
    select: { id: true, role: true },
  })
  if (assignees.length !== assigneeIds.length) {
    throw new MessageReminderError(
      'VALIDATION_ERROR',
      'Selected assignees must be active internal users',
      400,
    )
  }

  const accessResults = await Promise.all(
    assignees.map((assignee: Pick<User, 'id' | 'role'>) =>
      checkConversationAccess(assignee.id, assignee.role, message.conversationId, 'read'),
    ),
  )
  if (accessResults.some((access) => !access.ok)) {
    throw new MessageReminderError(
      'VALIDATION_ERROR',
      'Every assignee must have access to this conversation',
      400,
    )
  }

  const event = await prisma.calendarEvent.create({
    data: {
      title: 'Message reminder',
      type: CalendarEventType.REMINDER,
      startTime,
      endTime: new Date(startTime.getTime() + 30 * 60_000),
      isAllDay: false,
      createdById: input.userId,
      sourceMessageId: message.id,
      assignees: { create: assigneeIds.map((userId) => ({ userId })) },
    },
    include: eventDetailInclude,
  })

  return normalizeCalendarEvent(event)
}
