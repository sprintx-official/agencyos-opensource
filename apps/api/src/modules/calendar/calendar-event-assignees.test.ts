import { beforeEach, describe, expect, it, vi } from 'vitest'

const db = vi.hoisted(() => ({
  findUsers: vi.fn(),
  createEvent: vi.fn(),
  updateEvent: vi.fn(),
}))

vi.mock('../../shared/lib/prisma', () => ({
  prisma: {
    user: { findMany: db.findUsers },
    calendarEvent: { create: db.createEvent, update: db.updateEvent },
  },
}))

import { createCalendarEvent, updateCalendarEvent } from './calendar.service'

const baseReminder = {
  title: 'Submit timesheet',
  type: 'REMINDER',
  startTime: '2026-08-22T10:00:00.000Z',
  endTime: '2026-08-22T10:30:00.000Z',
  isAllDay: false,
}

beforeEach(() => {
  vi.clearAllMocks()
  db.createEvent.mockResolvedValue({ id: 'event-1', assignees: [] })
  db.updateEvent.mockResolvedValue({ id: 'event-1', assignees: [] })
})

describe('createCalendarEvent assignees', () => {
  it('rejects reminder assignees that are not active internal users', async () => {
    db.findUsers.mockResolvedValue([{ id: 'active-user' }])

    await expect(
      createCalendarEvent(
        { ...baseReminder, assigneeIds: ['active-user', 'client-user'] },
        'creator-1',
      ),
    ).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
      message: 'Selected assignees must be active internal users',
      status: 400,
    })

    expect(db.createEvent).not.toHaveBeenCalled()
  })

  it('rejects reminders without an assignee', async () => {
    await expect(
      createCalendarEvent({ ...baseReminder, assigneeIds: [] }, 'creator-1'),
    ).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
      message: 'Select at least one assignee',
      status: 400,
    })

    expect(db.createEvent).not.toHaveBeenCalled()
  })
})

describe('updateCalendarEvent reminder delivery', () => {
  it('rejects clearing every assignee from an existing reminder', async () => {
    await expect(
      Reflect.apply(updateCalendarEvent, null, ['event-1', { assigneeIds: [] }, 'REMINDER']),
    ).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
      message: 'Select at least one assignee',
      status: 400,
    })

    expect(db.updateEvent).not.toHaveBeenCalled()
  })

  it('makes every assignee eligible again when the reminder is rescheduled', async () => {
    await updateCalendarEvent('event-1', { startTime: '2026-08-23T10:00:00.000Z' })

    expect(db.updateEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          assignees: {
            updateMany: {
              where: {},
              data: { reminderNotifiedAt: null },
            },
          },
        }),
      }),
    )
  })
})
