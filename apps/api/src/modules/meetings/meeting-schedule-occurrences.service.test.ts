import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '../../shared/lib/prisma'
import {
  buildOccurrenceKey,
  dateRange,
  generateMeetingScheduleOccurrences,
  localDateTimeToUtc,
  shouldGenerateOnDate,
} from './meeting-schedule-occurrences.service'

const scheduleRow = {
  id: 'schedule-1',
  title: 'Daily Opening',
  meetingType: 'TEAM_MEETING',
  sessionLabel: 'Opening',
  agendaText: null,
  timezone: 'Asia/Karachi',
  startDate: '2026-07-01',
  endDate: null,
  startTimeLocal: '11:00',
  durationMinutes: 30,
  workingDays: [1, 2, 3, 4, 5],
  teamId: null,
  conversationId: 'conversation-1',
  createdById: 'owner-1',
  isActive: true,
  createdAt: new Date('2026-07-01T00:00:00.000Z'),
  updatedAt: new Date('2026-07-01T00:00:00.000Z'),
  deletedAt: null,
  participants: [{ id: 'participant-1', userId: 'user-1' }],
  exceptions: [],
}

vi.mock('../../shared/lib/prisma', () => {
  const findMany = vi.fn()
  const tx = {
    $queryRaw: vi.fn(async () => [{ id: 'schedule-1' }]),
    meetingSchedule: {
      findMany,
      findFirst: vi.fn(
        async ({ where }) =>
          (await findMany()).find(
            (schedule: { id: string; isActive: boolean }) =>
              schedule.id === where.id && schedule.isActive,
          ) ?? null,
      ),
    },
    meetingScheduleException: { findMany: vi.fn() },
    meeting: {
      findMany: vi.fn(),
      create: vi.fn(async ({ data }) => ({ id: 'meeting-1', ...data })),
      updateMany: vi.fn(async () => ({ count: 1 })),
    },
    meetingAttendee: {
      deleteMany: vi.fn(),
      createMany: vi.fn(),
    },
  }
  return {
    prisma: { ...tx, $transaction: vi.fn(async (fn) => fn(tx)) },
  }
})

function mockedDb() {
  return prisma as unknown as {
    meetingSchedule: { findMany: ReturnType<typeof vi.fn> }
    meetingScheduleException: { findMany: ReturnType<typeof vi.fn> }
    meeting: {
      findMany: ReturnType<typeof vi.fn>
      create: ReturnType<typeof vi.fn>
      updateMany: ReturnType<typeof vi.fn>
    }
    meetingAttendee: {
      deleteMany: ReturnType<typeof vi.fn>
      createMany: ReturnType<typeof vi.fn>
    }
  }
}

function resetOccurrenceMocks() {
  vi.clearAllMocks()
  mockedDb().meetingSchedule.findMany.mockResolvedValue([])
  mockedDb().meetingScheduleException.findMany.mockResolvedValue([])
  mockedDb().meeting.findMany.mockResolvedValue([])
  mockedDb().meeting.updateMany.mockResolvedValue({ count: 1 })
}

describe('meeting schedule occurrence generation helpers', () => {
  beforeEach(resetOccurrenceMocks)

  it('builds stable occurrence keys', () => {
    expect(
      buildOccurrenceKey({
        scheduleId: 'schedule-1',
        localDate: '2026-07-01',
        startTimeLocal: '11:00',
      }),
    ).toBe('schedule-1:2026-07-01:11:00')
  })

  it('walks inclusive local date ranges', () => {
    expect(dateRange('2026-07-01', '2026-07-03')).toEqual([
      '2026-07-01',
      '2026-07-02',
      '2026-07-03',
    ])
  })

  it('skips weekends and exception dates', () => {
    expect(
      shouldGenerateOnDate({
        localDate: '2026-07-04',
        schedule: { startDate: '2026-07-01', endDate: null, workingDays: [1, 2, 3, 4, 5] },
        skippedDates: new Set(),
      }),
    ).toBe(false)
    expect(
      shouldGenerateOnDate({
        localDate: '2026-07-03',
        schedule: { startDate: '2026-07-01', endDate: null, workingDays: [1, 2, 3, 4, 5] },
        skippedDates: new Set(['2026-07-03']),
      }),
    ).toBe(false)
  })

  it('converts local schedule time to UTC', () => {
    expect(localDateTimeToUtc('2026-07-01', '11:00', 'Asia/Karachi').toISOString()).toBe(
      '2026-07-01T06:00:00.000Z',
    )
  })

  it('creates generated meeting occurrences with attendees', async () => {
    vi.mocked(prisma.meetingSchedule.findMany).mockResolvedValue([{ ...scheduleRow }] as never)

    const result = await generateMeetingScheduleOccurrences({
      now: new Date('2026-07-01T00:00:00.000Z'),
      horizonDays: 0,
    })

    expect(result).toEqual({ created: 1, restored: 0, updated: 0, skipped: 0 })
    expect(mockedDb().meeting.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        title: 'Daily Opening',
        startTime: new Date('2026-07-01T06:00:00.000Z'),
        endTime: new Date('2026-07-01T06:30:00.000Z'),
        scheduleOccurrenceKey: 'schedule-1:2026-07-01:11:00',
        attendees: { create: [{ userId: 'user-1' }] },
      }),
    })
  })

  it('honors a newly skipped date when reloading a series inside the generation transaction', async () => {
    vi.mocked(prisma.meetingSchedule.findMany).mockResolvedValue([{ ...scheduleRow }] as never)
    vi.mocked(prisma.meetingSchedule.findFirst).mockResolvedValueOnce({
      ...scheduleRow,
      exceptions: [{ date: '2026-07-01' }],
    } as never)

    await generateMeetingScheduleOccurrences({
      now: new Date('2026-07-01T00:00:00Z'),
      horizonDays: 0,
    })

    expect(prisma.meeting.create).not.toHaveBeenCalled()
  })

  it('does not generate occurrences when a series ends before the generation transaction', async () => {
    vi.mocked(prisma.meetingSchedule.findMany).mockResolvedValue([{ ...scheduleRow }] as never)
    vi.mocked(prisma.meetingSchedule.findFirst).mockResolvedValueOnce(null)

    await generateMeetingScheduleOccurrences({
      now: new Date('2026-07-01T00:00:00Z'),
      horizonDays: 0,
    })

    expect(prisma.meeting.create).not.toHaveBeenCalled()
  })

  it('uses each schedule timezone to choose the local occurrence date', async () => {
    vi.mocked(prisma.meetingSchedule.findMany).mockResolvedValue([
      {
        ...scheduleRow,
        id: 'schedule-tz',
        startDate: '2026-07-02',
        workingDays: [4],
      },
    ] as never)

    const result = await generateMeetingScheduleOccurrences({
      now: new Date('2026-07-01T23:30:00.000Z'),
      horizonDays: 0,
    })

    expect(result).toEqual({ created: 1, restored: 0, updated: 0, skipped: 0 })
    expect(mockedDb().meeting.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        startTime: new Date('2026-07-02T06:00:00.000Z'),
        scheduleOccurrenceDate: '2026-07-02',
        scheduleOccurrenceKey: 'schedule-tz:2026-07-02:11:00',
      }),
    })
  })

  it('does not create missing occurrences whose start time has already passed', async () => {
    vi.mocked(prisma.meetingSchedule.findMany).mockResolvedValue([{ ...scheduleRow }] as never)

    const result = await generateMeetingScheduleOccurrences({
      now: new Date('2026-07-01T07:00:00.000Z'),
      horizonDays: 0,
    })

    expect(result).toEqual({ created: 0, restored: 0, updated: 0, skipped: 1 })
    expect(mockedDb().meeting.create).not.toHaveBeenCalled()
  })

  it('replaces user attendees on existing future generated occurrences', async () => {
    vi.mocked(prisma.meetingSchedule.findMany).mockResolvedValue([
      {
        ...scheduleRow,
        participants: [{ userId: 'user-1' }, { userId: 'user-2' }],
      },
    ] as never)
    mockedDb()
      .meeting.findMany.mockResolvedValueOnce([
        {
          id: 'meeting-existing',
          scheduleOccurrenceKey: 'schedule-1:2026-07-01:11:00',
          startTime: new Date('2026-07-01T06:00:00.000Z'),
          recordingStorageKey: null,
          deletedAt: null,
        },
      ])
      .mockResolvedValueOnce([])

    const result = await generateMeetingScheduleOccurrences({
      now: new Date('2026-07-01T00:00:00.000Z'),
      horizonDays: 0,
    })

    expect(result).toEqual({ created: 0, restored: 0, updated: 1, skipped: 0 })
    expect(mockedDb().meeting.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'meeting-existing',
        startTime: { gt: new Date('2026-07-01T00:00:00.000Z') },
        actualStartTime: null,
        recordingStorageKey: null,
        deletedAt: null,
        huddle: null,
      },
      data: expect.objectContaining({ title: 'Daily Opening' }),
    })
    expect(mockedDb().meetingAttendee.deleteMany).toHaveBeenCalledWith({
      where: { meetingId: 'meeting-existing', userId: { not: null } },
    })
    expect(mockedDb().meetingAttendee.createMany).toHaveBeenCalledWith({
      data: [
        { meetingId: 'meeting-existing', userId: 'user-1' },
        { meetingId: 'meeting-existing', userId: 'user-2' },
      ],
      skipDuplicates: true,
    })
  })

  it('updates restored generated occurrences to the current schedule shape', async () => {
    vi.mocked(prisma.meetingSchedule.findMany).mockResolvedValue([
      {
        ...scheduleRow,
        title: 'Updated Opening',
        durationMinutes: 45,
      },
    ] as never)
    mockedDb()
      .meeting.findMany.mockResolvedValueOnce([
        {
          id: 'meeting-restored',
          scheduleOccurrenceKey: 'schedule-1:2026-07-01:11:00',
          startTime: new Date('2026-07-01T06:00:00.000Z'),
          recordingStorageKey: null,
          deletedAt: new Date('2026-06-30T00:00:00.000Z'),
        },
      ])
      .mockResolvedValueOnce([])

    const result = await generateMeetingScheduleOccurrences({
      now: new Date('2026-07-01T00:00:00.000Z'),
      horizonDays: 0,
    })

    expect(result).toEqual({ created: 0, restored: 1, updated: 0, skipped: 0 })
    expect(mockedDb().meeting.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'meeting-restored',
        startTime: { gt: new Date('2026-07-01T00:00:00.000Z') },
        actualStartTime: null,
        recordingStorageKey: null,
        deletedAt: { not: null },
        huddle: null,
      },
      data: expect.objectContaining({
        deletedAt: null,
        title: 'Updated Opening',
        endTime: new Date('2026-07-01T06:45:00.000Z'),
      }),
    })
  })

  it('does not rewrite future generated occurrences once a huddle is attached', async () => {
    vi.mocked(prisma.meetingSchedule.findMany).mockResolvedValue([
      {
        ...scheduleRow,
        participants: [{ userId: 'user-1' }, { userId: 'user-2' }],
      },
    ] as never)
    mockedDb()
      .meeting.findMany.mockResolvedValueOnce([
        {
          id: 'meeting-active-huddle',
          scheduleOccurrenceKey: 'schedule-1:2026-07-01:11:00',
          startTime: new Date('2026-07-01T06:00:00.000Z'),
          recordingStorageKey: null,
          deletedAt: null,
        },
      ])
      .mockResolvedValueOnce([])
    mockedDb().meeting.updateMany.mockResolvedValueOnce({ count: 0 })

    const result = await generateMeetingScheduleOccurrences({
      now: new Date('2026-07-01T00:00:00.000Z'),
      horizonDays: 0,
    })

    expect(result).toEqual({ created: 0, restored: 0, updated: 0, skipped: 0 })
    expect(mockedDb().meeting.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'meeting-active-huddle',
          huddle: null,
        }),
      }),
    )
    expect(mockedDb().meetingAttendee.deleteMany).not.toHaveBeenCalled()
    expect(mockedDb().meetingAttendee.createMany).not.toHaveBeenCalled()
  })

  it('soft deletes obsolete future generated occurrences for changed schedule shape', async () => {
    vi.mocked(prisma.meetingSchedule.findMany).mockResolvedValue([{ ...scheduleRow }] as never)
    mockedDb().meeting.findMany.mockResolvedValue([
      {
        id: 'meeting-old',
        scheduleOccurrenceKey: 'schedule-1:2026-07-01:10:00',
        startTime: new Date('2026-07-01T05:00:00.000Z'),
        recordingStorageKey: null,
        deletedAt: null,
      },
    ])

    await generateMeetingScheduleOccurrences({
      now: new Date('2026-07-01T00:00:00.000Z'),
      horizonDays: 0,
    })

    expect(mockedDb().meeting.updateMany).toHaveBeenCalledWith({
      where: expect.objectContaining({
        id: { in: ['meeting-old'] },
        scheduleId: 'schedule-1',
        recordingStorageKey: null,
        deletedAt: null,
        huddle: null,
      }),
      data: { deletedAt: expect.any(Date) },
    })
    expect(mockedDb().meeting.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ huddle: null }),
      }),
    )
  })
})
