import { afterEach, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  findMany: vi.fn(),
  dispatch: vi.fn(),
  getIO: vi.fn(() => ({ id: 'io' })),
}))

vi.mock('@prisma/client', () => ({ EntityType: { MEETING: 'MEETING' } }))
vi.mock('../../../shared/lib/prisma', () => ({
  prisma: { meeting: { findMany: mocks.findMany } },
}))
vi.mock('../../../shared/lib/logger', () => ({ logger: { info: vi.fn(), error: vi.fn() } }))
vi.mock('../../../shared/socket', () => ({ getIO: mocks.getIO }))
vi.mock('../../notifications/notification-dispatcher', () => ({ dispatch: mocks.dispatch }))

import { processMeetingReminders } from '../meeting-reminders'

afterEach(() => {
  vi.useRealTimers()
  vi.clearAllMocks()
})

it('looks ahead 15 minutes and sends a persistent reminder to the organizer and attendees', async () => {
  vi.useFakeTimers()
  const now = new Date('2026-12-01T06:45:00.000Z')
  const startTime = new Date('2026-12-01T07:00:00.000Z')
  vi.setSystemTime(now)
  mocks.findMany.mockResolvedValue([
    {
      id: 'meeting-1',
      title: 'BD Team Productive Session',
      startTime,
      createdById: 'organizer',
      attendees: [{ userId: 'organizer' }, { userId: 'attendee' }],
    },
  ])

  await processMeetingReminders()

  expect(mocks.findMany).toHaveBeenCalledWith(
    expect.objectContaining({ where: { deletedAt: null, startTime: { gt: now, lte: startTime } } }),
  )
  expect(mocks.dispatch).toHaveBeenCalledExactlyOnceWith(
    { id: 'io' },
    expect.objectContaining({
      recipientIds: ['organizer', 'attendee'],
      type: 'MEETING_REMINDER',
      persist: true,
      dedup: { entityType: 'MEETING', entityId: 'meeting-1' },
      payload: expect.objectContaining({ title: 'Meeting in 15 min', meetingId: 'meeting-1' }),
    }),
  )
})

it('uses the actual minutes remaining when a reminder is first processed late', async () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-12-01T06:55:00.000Z'))
  mocks.findMany.mockResolvedValue([
    {
      id: 'meeting-1',
      title: 'BD Team Productive Session',
      startTime: new Date('2026-12-01T07:00:00.000Z'),
      createdById: 'organizer',
      attendees: [],
    },
  ])

  await processMeetingReminders()

  expect(mocks.dispatch).toHaveBeenCalledWith(
    { id: 'io' },
    expect.objectContaining({ payload: expect.objectContaining({ title: 'Meeting in 5 min' }) }),
  )
})
