import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const db = vi.hoisted(() => ({
  findMessage: vi.fn(),
  findUsers: vi.fn(),
  createEvent: vi.fn(),
  checkAccess: vi.fn(),
}))

vi.mock('../../shared/lib/prisma', () => ({
  prisma: {
    message: { findFirst: db.findMessage },
    user: { findMany: db.findUsers },
    calendarEvent: { create: db.createEvent },
  },
}))

vi.mock('../../shared/lib/conversation-access', () => ({
  checkConversationAccess: db.checkAccess,
}))

import { createMessageReminder, MessageReminderError } from './calendar-message-reminders.service'

const remindAt = '2026-08-20T12:00:00.000Z'
const input = {
  userId: 'creator-1',
  role: 'BUILDER',
  messageId: 'message-1',
  remindAt,
  assigneeIds: ['creator-1', 'teammate-1', 'teammate-1'],
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-08-20T10:00:00.000Z'))
  db.findMessage.mockResolvedValue({ id: 'message-1', conversationId: 'conversation-1' })
  db.findUsers.mockResolvedValue([
    { id: 'creator-1', role: 'BUILDER', status: 'ACTIVE', deletedAt: null },
    { id: 'teammate-1', role: 'BD', status: 'ACTIVE', deletedAt: null },
  ])
  db.checkAccess.mockResolvedValue({
    ok: true,
    conversation: {
      id: 'conversation-1',
      type: 'CHANNEL',
      projectId: null,
      accountId: null,
      deletedAt: null,
    },
  })
  db.createEvent.mockResolvedValue({ id: 'event-1', assignees: [] })
})

afterEach(() => vi.useRealTimers())

describe('createMessageReminder', () => {
  it('creates a 30-minute message-backed reminder for unique assignees', async () => {
    await createMessageReminder(input)

    expect(db.createEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          title: 'Message reminder',
          type: 'REMINDER',
          startTime: new Date('2026-08-20T12:00:00.000Z'),
          endTime: new Date('2026-08-20T12:30:00.000Z'),
          isAllDay: false,
          createdById: 'creator-1',
          sourceMessageId: 'message-1',
          assignees: {
            create: [{ userId: 'creator-1' }, { userId: 'teammate-1' }],
          },
        },
      }),
    )
  })

  it('rejects a missing or deleted message', async () => {
    db.findMessage.mockResolvedValue(null)

    await expect(createMessageReminder(input)).rejects.toMatchObject({
      code: 'NOT_FOUND',
      message: 'Message not found',
      status: 404,
    })
  })

  it('rejects a caller without access to the message', async () => {
    db.checkAccess.mockResolvedValueOnce({ ok: false, reason: 'forbidden', conversation: null })

    await expect(createMessageReminder(input)).rejects.toMatchObject({
      code: 'FORBIDDEN',
      message: 'You do not have access to this message',
      status: 403,
    })
  })

  it('rejects a reminder time that is not in the future', async () => {
    await expect(
      createMessageReminder({ ...input, remindAt: '2026-08-20T10:00:00.000Z' }),
    ).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
      message: 'Reminder time must be in the future',
      status: 400,
    })
  })

  it('rejects an empty assignee list', async () => {
    await expect(createMessageReminder({ ...input, assigneeIds: [] })).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
      message: 'Select at least one assignee',
      status: 400,
    })
  })

  it('rejects an assignee who is not returned by the active internal user lookup', async () => {
    db.findUsers.mockResolvedValue([
      { id: 'creator-1', role: 'BUILDER', status: 'ACTIVE', deletedAt: null },
    ])

    await expect(createMessageReminder(input)).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
      message: 'Selected assignees must be active internal users',
      status: 400,
    })
  })

  it('rejects an assignee without access to the conversation', async () => {
    db.checkAccess.mockImplementation(async (userId: string) => ({
      ok: userId !== 'teammate-1',
      conversation: null,
      reason: 'forbidden',
    }))

    await expect(createMessageReminder(input)).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
      message: 'Every assignee must have access to this conversation',
      status: 400,
    })
  })

  it('exposes only supported typed errors', () => {
    expect(new MessageReminderError('NOT_FOUND', 'missing', 404)).toMatchObject({
      code: 'NOT_FOUND',
      message: 'missing',
      status: 404,
    })
  })
})
