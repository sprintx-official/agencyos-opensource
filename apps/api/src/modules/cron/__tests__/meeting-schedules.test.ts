import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '../../../shared/lib/prisma'
import {
  processMeetingScheduleGeneration,
  processMeetingStartNotifications,
} from '../meeting-schedules'
import { generateMeetingScheduleOccurrences } from '../../meetings/meeting-schedules.service'

const dispatchMock = vi.fn()
const startScheduledMeetingHuddleRingMock = vi.fn()

vi.mock('../../../shared/socket', () => ({
  getIO: () => ({ to: vi.fn(() => ({ emit: vi.fn() })) }),
}))

vi.mock('../../notifications/notification-dispatcher', () => ({
  dispatch: (...args: unknown[]) => dispatchMock(...args),
}))

vi.mock('../../meetings/meeting-schedules.service', () => ({
  generateMeetingScheduleOccurrences: vi.fn(async () => ({
    created: 1,
    restored: 0,
    updated: 0,
    skipped: 2,
  })),
}))

vi.mock('../../meetings/scheduled-huddle.service', () => ({
  startScheduledMeetingHuddleRing: (...args: unknown[]) =>
    startScheduledMeetingHuddleRingMock(...args),
}))

vi.mock('../../calls/calls.livekit-client', () => ({
  isCallsEnabled: true,
}))

vi.mock('../../../shared/lib/prisma', () => ({
  prisma: {
    meeting: {
      findMany: vi.fn(),
    },
  },
}))

vi.mock('../../../shared/lib/logger', () => ({
  logger: {
    info: vi.fn(),
    error: vi.fn(),
  },
}))

describe('meeting schedule cron', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('runs occurrence generation', async () => {
    await expect(processMeetingScheduleGeneration()).resolves.toEqual({
      created: 1,
      restored: 0,
      updated: 0,
      skipped: 2,
    })
    expect(generateMeetingScheduleOccurrences).toHaveBeenCalledOnce()
  })

  it('dispatches start notifications to generated meeting attendees', async () => {
    vi.mocked(prisma.meeting.findMany).mockResolvedValue([
      {
        id: 'meeting-1',
        title: 'Daily Opening',
        scheduleOccurrenceKey: 'schedule-1:2026-07-01:11:00',
        attendees: [{ userId: 'user-1' }, { userId: 'user-2' }],
        createdById: 'owner-1',
      },
    ] as never)
    startScheduledMeetingHuddleRingMock.mockResolvedValue({
      checked: true,
      huddleId: 'huddle-1',
      conversationId: 'conversation-1',
      created: true,
      ringed: 3,
    })

    const result = await processMeetingStartNotifications(new Date('2026-07-01T06:00:00.000Z'))

    expect(result).toEqual({ notified: 3, checked: 1 })
    const query = vi.mocked(prisma.meeting.findMany).mock.calls[0]?.[0] as {
      where?: { scheduleOccurrenceKey?: unknown; scheduleId?: unknown }
    }
    expect(query.where?.scheduleOccurrenceKey).toEqual({ not: null })
    expect(query.where?.scheduleId).toBeUndefined()
    expect(startScheduledMeetingHuddleRingMock).toHaveBeenCalledWith({
      meetingId: 'meeting-1',
      now: new Date('2026-07-01T06:00:00.000Z'),
    })
    expect(dispatchMock).not.toHaveBeenCalled()
  })
})
