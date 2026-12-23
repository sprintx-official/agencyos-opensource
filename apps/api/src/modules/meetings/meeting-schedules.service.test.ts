import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '../../shared/lib/prisma'
import {
  createGlobalException,
  createScheduleException,
  listScheduleExceptions,
  listMeetingSchedules,
  normalizeWorkingDays,
  softDeleteMeetingSchedule,
  toScheduleInfo,
  updateMeetingSchedule,
} from './meeting-schedules.service'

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
  teams: [],
  participants: [{ id: 'participant-1', userId: 'user-1' }],
  exceptions: [],
}

vi.mock('../../shared/lib/prisma', () => {
  const tx = {
    $queryRaw: vi.fn(async () => [{ id: 'schedule-1' }]),
    conversation: {
      create: vi.fn(async () => ({ id: 'conversation-1' })),
      updateMany: vi.fn(),
    },
    conversationMember: {
      deleteMany: vi.fn(),
      createMany: vi.fn(),
    },
    meetingScheduleTeam: {
      deleteMany: vi.fn(),
      createMany: vi.fn(),
    },
    meetingSchedule: {
      create: vi.fn(async ({ data }) => ({ ...scheduleRow, ...data })),
      findFirst: vi.fn(async () => ({ ...scheduleRow })),
      update: vi.fn(async ({ data }) => ({ ...scheduleRow, ...data })),
    },
    meetingScheduleParticipant: {
      deleteMany: vi.fn(),
      createMany: vi.fn(),
    },
    meetingScheduleException: {
      upsert: vi.fn(async ({ create: data }) => ({
        id: 'exception-1',
        scheduleId: data.scheduleId ?? null,
        date: data.date,
        reason: data.reason,
        createdById: data.createdById,
        createdAt: new Date('2026-07-01T00:00:00.000Z'),
      })),
    },
    user: { count: vi.fn(async () => 2), findMany: vi.fn() },
    meeting: { updateMany: vi.fn(async () => ({ count: 1 })) },
  }
  return {
    prisma: {
      __tx: tx,
      $transaction: vi.fn(async (fn) => fn(tx)),
      meetingSchedule: {
        findMany: vi.fn(),
        findFirst: vi.fn(async () => ({ ...scheduleRow })),
      },
      meetingScheduleException: {
        findMany: vi.fn(),
        create: vi.fn(async ({ data }) => ({
          id: 'exception-1',
          scheduleId: data.scheduleId ?? null,
          date: data.date,
          reason: data.reason,
          createdById: data.createdById,
          createdAt: new Date('2026-07-01T00:00:00.000Z'),
        })),
        deleteMany: vi.fn(async () => ({ count: 1 })),
      },
      team: {
        findFirst: vi.fn(async () => ({ id: 'team-1' })),
        findMany: vi.fn(async ({ where }) => where.id.in.map((id: string) => ({ id }))),
      },
      meeting: {
        findUnique: vi.fn(),
        findMany: vi.fn(),
        create: vi.fn(async ({ data }) => ({ id: 'meeting-1', ...data })),
        update: vi.fn(),
        updateMany: vi.fn(async () => ({ count: 1 })),
      },
      meetingAttendee: {
        deleteMany: vi.fn(),
        createMany: vi.fn(),
      },
    },
  }
})

function mockedDb() {
  return prisma as unknown as {
    __tx: {
      user: { count: ReturnType<typeof vi.fn>; findMany: ReturnType<typeof vi.fn> }
      meetingSchedule: {
        create: ReturnType<typeof vi.fn>
        findFirst: ReturnType<typeof vi.fn>
        update: ReturnType<typeof vi.fn>
      }
      meeting: { updateMany: ReturnType<typeof vi.fn> }
      conversation: { create: ReturnType<typeof vi.fn>; updateMany: ReturnType<typeof vi.fn> }
      conversationMember: {
        deleteMany: ReturnType<typeof vi.fn>
        createMany: ReturnType<typeof vi.fn>
      }
      meetingScheduleTeam: {
        deleteMany: ReturnType<typeof vi.fn>
        createMany: ReturnType<typeof vi.fn>
      }
      meetingScheduleParticipant: {
        deleteMany: ReturnType<typeof vi.fn>
        createMany: ReturnType<typeof vi.fn>
      }
    }
    meetingSchedule: {
      findFirst: ReturnType<typeof vi.fn>
      findMany: ReturnType<typeof vi.fn>
    }
    meetingScheduleException: {
      findMany: ReturnType<typeof vi.fn>
      create: ReturnType<typeof vi.fn>
    }
    team: {
      findFirst: ReturnType<typeof vi.fn>
      findMany: ReturnType<typeof vi.fn>
    }
    meeting: {
      findUnique: ReturnType<typeof vi.fn>
      findMany: ReturnType<typeof vi.fn>
      create: ReturnType<typeof vi.fn>
      update: ReturnType<typeof vi.fn>
      updateMany: ReturnType<typeof vi.fn>
    }
    meetingAttendee: {
      deleteMany: ReturnType<typeof vi.fn>
      createMany: ReturnType<typeof vi.fn>
    }
  }
}

function resetScheduleMocks() {
  vi.clearAllMocks()
  mockedDb().__tx.user.count.mockImplementation(async ({ where }) => where.id.in.length)
  mockedDb().__tx.meetingSchedule.findFirst.mockResolvedValue({ ...scheduleRow })
  mockedDb().__tx.meeting.updateMany.mockResolvedValue({ count: 1 })
  mockedDb().meetingSchedule.findFirst.mockResolvedValue({ ...scheduleRow })
  mockedDb().meetingSchedule.findMany.mockResolvedValue([])
  mockedDb().team.findFirst.mockResolvedValue({ id: 'team-1' })
  mockedDb().team.findMany.mockImplementation(async ({ where }) =>
    where.id.in.map((id: string) => ({ id })),
  )
  mockedDb().meetingScheduleException.findMany.mockResolvedValue([])
  mockedDb().meeting.findUnique.mockResolvedValue(null)
  mockedDb().meeting.findMany.mockResolvedValue([])
}

describe('meeting schedule service', () => {
  beforeEach(resetScheduleMocks)

  it('normalizes working days to unique sorted weekdays', () => {
    expect(normalizeWorkingDays([5, 1, 1, 3])).toEqual([1, 3, 5])
    expect(normalizeWorkingDays([])).toEqual([1, 2, 3, 4, 5])
    expect(normalizeWorkingDays('bad')).toEqual([1, 2, 3, 4, 5])
  })

  it('maps JSON working days to API arrays', () => {
    expect(toScheduleInfo({ ...scheduleRow, workingDays: [5, 2, 2] } as never).workingDays).toEqual(
      [2, 5],
    )
  })

  it('lists only active schedules for non-owner managers by creator or participant', async () => {
    vi.mocked(prisma.meetingSchedule.findMany).mockResolvedValue([])

    await listMeetingSchedules({ userId: 'hr-1', role: 'HR' })

    expect(prisma.meetingSchedule.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          deletedAt: null,
          OR: [{ createdById: 'hr-1' }, { participants: { some: { userId: 'hr-1' } } }],
        }),
      }),
    )
  })

  it('allows owners and schedule creators to update schedules after merging participant state', async () => {
    const result = await updateMeetingSchedule({
      id: 'schedule-1',
      input: { teamId: '' },
      userId: 'owner-1',
      role: 'OWNER',
    })

    expect(result?.id).toBe('schedule-1')
    expect(mockedDb().__tx.meetingSchedule.update).toHaveBeenCalled()
    expect(mockedDb().__tx.conversationMember.createMany).toHaveBeenCalledWith({
      data: [
        { conversationId: 'conversation-1', userId: 'user-1', addedById: 'owner-1' },
        { conversationId: 'conversation-1', userId: 'owner-1', addedById: 'owner-1' },
      ],
      skipDuplicates: true,
    })
  })

  it('renames the backing channel when the schedule title changes', async () => {
    await updateMeetingSchedule({
      id: 'schedule-1',
      input: { title: ' Daily Standup ' },
      userId: 'owner-1',
      role: 'OWNER',
    })

    expect(mockedDb().__tx.conversation.updateMany).toHaveBeenCalledWith({
      where: { id: 'conversation-1', type: 'CHANNEL', deletedAt: null },
      data: { title: 'Daily Standup' },
    })
  })

  it('rejects HR updates for schedules they did not create', async () => {
    vi.mocked(prisma.meetingSchedule.findFirst).mockResolvedValue(null)

    await expect(
      updateMeetingSchedule({
        id: 'schedule-1',
        input: { title: 'Nope' },
        userId: 'hr-2',
        role: 'HR',
      }),
    ).resolves.toBeNull()
  })

  it('names inactive participants when a schedule roster is rejected', async () => {
    mockedDb().__tx.user.count.mockResolvedValueOnce(0)
    mockedDb().__tx.user.findMany.mockResolvedValueOnce([
      { id: 'user-1', firstName: 'Aisha', lastName: 'Kerr', role: 'BD', status: 'INACTIVE' },
    ])

    await expect(
      updateMeetingSchedule({
        id: 'schedule-1',
        input: { participantUserIds: ['user-1'] },
        userId: 'owner-1',
        role: 'OWNER',
      }),
    ).rejects.toThrow('Aisha Kerr (inactive account)')
  })

  it('ends an existing series without revalidating its roster', async () => {
    mockedDb().__tx.user.count.mockResolvedValue(0)

    const result = await updateMeetingSchedule({
      id: 'schedule-1',
      input: { isActive: false },
      userId: 'owner-1',
      role: 'OWNER',
    })

    expect(result?.isActive).toBe(false)
    expect(mockedDb().__tx.user.count).not.toHaveBeenCalled()
    expect(mockedDb().__tx.meeting.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          scheduleId: 'schedule-1',
          startTime: { gt: expect.any(Date) },
        }),
      }),
    )
  })

  it('soft deletes schedules instead of removing rows', async () => {
    await softDeleteMeetingSchedule({ id: 'schedule-1', userId: 'owner-1', role: 'OWNER' })

    expect(mockedDb().__tx.meetingSchedule.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'schedule-1' },
        data: { deletedAt: expect.any(Date), isActive: false },
      }),
    )
  })

  it('cancels future unstarted generated occurrences when deleting schedules', async () => {
    await expect(
      softDeleteMeetingSchedule({
        id: 'schedule-1',
        userId: 'owner-1',
        role: 'OWNER',
      }),
    ).resolves.toBe(true)

    expect(mockedDb().__tx.meeting.updateMany).toHaveBeenCalledWith({
      where: {
        scheduleId: 'schedule-1',
        scheduleOccurrenceKey: { not: null },
        startTime: { gt: expect.any(Date) },
        actualStartTime: null,
        recordingStorageKey: null,
        deletedAt: null,
        huddle: null,
      },
      data: { deletedAt: expect.any(Date) },
    })
  })

  it('cancels future unstarted generated occurrences when deactivating schedules', async () => {
    await updateMeetingSchedule({
      id: 'schedule-1',
      input: { isActive: false },
      userId: 'owner-1',
      role: 'OWNER',
    })

    expect(mockedDb().__tx.meeting.updateMany).toHaveBeenCalledWith({
      where: {
        scheduleId: 'schedule-1',
        scheduleOccurrenceKey: { not: null },
        startTime: { gt: expect.any(Date) },
        actualStartTime: null,
        recordingStorageKey: null,
        deletedAt: null,
        huddle: null,
      },
      data: { deletedAt: expect.any(Date) },
    })
  })

  it('creates schedule-specific and global exceptions', async () => {
    await expect(
      createScheduleException({
        scheduleId: 'schedule-1',
        input: { date: '2026-07-04', reason: 'Holiday' },
        userId: 'owner-1',
        role: 'OWNER',
      }),
    ).resolves.toEqual(expect.objectContaining({ scheduleId: 'schedule-1' }))

    await expect(
      createGlobalException({
        input: { date: '2026-07-05', reason: 'Company holiday' },
        createdById: 'owner-1',
      }),
    ).resolves.toEqual(expect.objectContaining({ scheduleId: null }))

    expect(mockedDb().__tx.meeting.updateMany).toHaveBeenCalledWith({
      where: expect.objectContaining({
        scheduleId: 'schedule-1',
        scheduleOccurrenceDate: '2026-07-04',
        huddle: null,
      }),
      data: { deletedAt: expect.any(Date) },
    })
    expect(mockedDb().meeting.updateMany).toHaveBeenCalledWith({
      where: expect.objectContaining({
        scheduleOccurrenceDate: '2026-07-05',
        huddle: null,
      }),
      data: { deletedAt: expect.any(Date) },
    })
  })

  it('scopes HR exception lists to global and owned schedule exceptions', async () => {
    await listScheduleExceptions({ month: '2026-07', userId: 'hr-1', role: 'HR' })

    expect(prisma.meetingScheduleException.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          date: { gte: '2026-07-01', lt: '2026-08-01' },
          OR: [{ scheduleId: null }, { schedule: { createdById: 'hr-1', deletedAt: null } }],
        },
      }),
    )
  })
})
