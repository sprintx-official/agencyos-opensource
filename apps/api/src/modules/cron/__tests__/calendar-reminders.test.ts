import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  findMany: vi.fn(),
  findNotifications: vi.fn(),
  markAssignees: vi.fn(),
  dispatch: vi.fn(),
  getIO: vi.fn(() => ({ id: 'io' })),
  info: vi.fn(),
  error: vi.fn(),
}))

vi.mock('../../../shared/lib/prisma', () => ({
  prisma: {
    calendarEvent: { findMany: mocks.findMany },
    calendarEventAssignee: { updateMany: mocks.markAssignees },
    notification: { findMany: mocks.findNotifications },
  },
}))
vi.mock('../../../shared/socket', () => ({ getIO: mocks.getIO }))
vi.mock('../../notifications/notification-dispatcher', () => ({ dispatch: mocks.dispatch }))
vi.mock('../../../shared/lib/logger', () => ({
  logger: { info: mocks.info, error: mocks.error },
}))

import { processCalendarReminders } from '../calendar-reminders'

beforeEach(() => {
  vi.clearAllMocks()
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-08-20T12:00:00.000Z'))
  mocks.dispatch.mockResolvedValue(undefined)
  mocks.findNotifications.mockResolvedValue([])
  mocks.markAssignees.mockResolvedValue({ count: 0 })
})

afterEach(() => vi.useRealTimers())

describe('processCalendarReminders', () => {
  it('dispatches an overdue undelivered reminder even when it is more than one hour old', async () => {
    mocks.findMany.mockResolvedValue([
      {
        id: 'event-old',
        title: 'Overdue reminder',
        startTime: new Date('2026-08-19T08:00:00.000Z'),
        assignees: [{ userId: 'user-1' }],
        sourceMessage: null,
      },
    ])

    await processCalendarReminders()

    expect(mocks.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          deletedAt: null,
          type: 'REMINDER',
          startTime: { lte: new Date('2026-08-20T12:00:00.000Z') },
          assignees: { some: { reminderNotifiedAt: null } },
        },
      }),
    )
    expect(mocks.dispatch).toHaveBeenCalledOnce()
  })

  it('marks only assignees whose persistent notification exists', async () => {
    mocks.findMany.mockResolvedValue([
      {
        id: 'event-1',
        title: 'Submit timesheet',
        startTime: new Date('2026-08-20T11:58:00.000Z'),
        assignees: [{ userId: 'user-1' }, { userId: 'user-2' }],
        sourceMessage: null,
      },
    ])
    mocks.findNotifications.mockResolvedValue([{ userId: 'user-1' }])
    mocks.markAssignees.mockResolvedValue({ count: 1 })

    const result = await processCalendarReminders()

    expect(mocks.markAssignees).toHaveBeenCalledWith({
      where: {
        calendarEventId: 'event-1',
        userId: { in: ['user-1'] },
        reminderNotifiedAt: null,
      },
      data: { reminderNotifiedAt: new Date('2026-08-20T12:00:00.000Z') },
    })
    expect(result).toEqual({ checked: 1, notified: 1 })
  })

  it('dispatches a message-backed reminder with exact message context and a capped excerpt', async () => {
    const content = `Remember this decision ${'x'.repeat(240)}`
    mocks.findMany.mockResolvedValue([
      {
        id: 'event-1',
        title: 'Message reminder',
        startTime: new Date('2026-08-20T11:59:00.000Z'),
        assignees: [{ userId: 'user-1' }],
        sourceMessage: {
          id: 'message-1',
          content,
          conversationId: 'conversation-1',
          parentMessageId: 'parent-1',
          conversation: { type: 'PROJECT_CHAT', projectId: 'project-1' },
        },
      },
    ])

    await processCalendarReminders()

    expect(mocks.dispatch).toHaveBeenCalledWith(
      { id: 'io' },
      expect.objectContaining({
        recipientIds: ['user-1'],
        type: 'CALENDAR_REMINDER',
        payload: {
          title: 'Reminder',
          body: content.substring(0, 200),
          tag: 'calendar:event-1',
          conversationId: 'conversation-1',
          conversationType: 'PROJECT_CHAT',
          messageId: 'message-1',
          parentMessageId: 'parent-1',
          projectId: 'project-1',
        },
      }),
    )
  })

  it('keeps ordinary calendar reminder payloads unchanged', async () => {
    mocks.findMany.mockResolvedValue([
      {
        id: 'event-2',
        title: 'Submit timesheet',
        startTime: new Date('2026-08-20T11:58:00.000Z'),
        assignees: [{ userId: 'user-2' }],
        sourceMessage: null,
      },
    ])

    await processCalendarReminders()

    expect(mocks.dispatch).toHaveBeenCalledWith(
      { id: 'io' },
      expect.objectContaining({
        payload: {
          title: 'Reminder',
          body: 'Submit timesheet',
          tag: 'calendar:event-2',
          projectId: null,
        },
      }),
    )
  })
})
