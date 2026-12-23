import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '../../shared/lib/prisma'
import { getTeamMemberIds } from '../teams/teams.service'
import { createMeetingSchedule, updateMeetingSchedule } from './meeting-schedules.service'

const nearFutureSchedule = {
  id: 'schedule-soon',
  title: 'New call meeting',
  meetingType: 'TEAM_MEETING',
  sessionLabel: 'opening',
  agendaText: 'test',
  timezone: 'Asia/Karachi',
  startDate: '2026-06-29',
  endDate: null,
  startTimeLocal: '17:38',
  durationMinutes: 30,
  workingDays: [1, 2, 3, 4, 5],
  teamId: null,
  conversationId: 'conversation-soon',
  createdById: 'owner-1',
  isActive: true,
  createdAt: new Date('2026-07-02T12:33:00.000Z'),
  updatedAt: new Date('2026-07-02T12:37:00.000Z'),
  deletedAt: null,
  participants: [
    { id: 'participant-1', userId: 'user-1' },
    { id: 'participant-2', userId: 'owner-1' },
  ],
  exceptions: [],
}

const input = {
  title: 'New call meeting',
  meetingType: 'TEAM_MEETING',
  sessionLabel: 'opening',
  agendaText: 'test',
  timezone: 'Asia/Karachi',
  startDate: '2026-06-29',
  endDate: null,
  startTimeLocal: '17:38',
  durationMinutes: 30,
  workingDays: [1, 2, 3, 4, 5],
  teamId: null,
  participantUserIds: ['user-1', 'owner-1'],
  isActive: true,
}

vi.mock('../../shared/lib/prisma', () => {
  const meetingScheduleException = { findMany: vi.fn(async () => []) }
  const meeting = {
    findUnique: vi.fn(async () => null),
    findMany: vi.fn(async () => []),
    create: vi.fn(async ({ data }) => ({ id: 'meeting-generated', ...data })),
    updateMany: vi.fn(async () => ({ count: 1 })),
  }
  const meetingAttendee = { deleteMany: vi.fn(), createMany: vi.fn() }
  const tx = {
    // Occurrence generation locks the schedule row, then works inside the same transaction.
    $queryRaw: vi.fn(async () => [{ id: 'schedule-soon' }]),
    conversation: { create: vi.fn(async () => ({ id: 'conversation-soon' })) },
    conversationMember: { deleteMany: vi.fn(), createMany: vi.fn() },
    meetingSchedule: {
      create: vi.fn(async () => ({ ...nearFutureSchedule })),
      findFirst: vi.fn(async () => ({ ...nearFutureSchedule })),
      update: vi.fn(async ({ data }) => ({ ...nearFutureSchedule, ...data })),
    },
    meetingScheduleParticipant: { deleteMany: vi.fn(), createMany: vi.fn() },
    user: { count: vi.fn(async () => 2) },
    meetingScheduleException,
    meeting,
    meetingAttendee,
  }

  return {
    prisma: {
      __tx: tx,
      $transaction: vi.fn(async (fn) => fn(tx)),
      meetingSchedule: {
        findMany: vi.fn(),
        findFirst: vi.fn(async () => ({ ...nearFutureSchedule })),
      },
      meetingScheduleException,
      team: {
        findFirst: vi.fn(async () => ({ id: 'team-1' })),
        findMany: vi.fn(async ({ where }) => where.id.in.map((id: string) => ({ id }))),
      },
      meeting,
      meetingAttendee,
    },
  }
})

vi.mock('../teams/teams.service', () => ({
  getTeamMemberIds: vi.fn(async () => []),
}))

function mockedDb() {
  return prisma as unknown as {
    __tx: {
      user: { count: ReturnType<typeof vi.fn> }
      meetingSchedule: {
        create: ReturnType<typeof vi.fn>
        findFirst: ReturnType<typeof vi.fn>
        update: ReturnType<typeof vi.fn>
      }
    }
    meetingSchedule: {
      findMany: ReturnType<typeof vi.fn>
      findFirst: ReturnType<typeof vi.fn>
    }
    team: {
      findMany: ReturnType<typeof vi.fn>
    }
    meeting: {
      findUnique: ReturnType<typeof vi.fn>
      findMany: ReturnType<typeof vi.fn>
      create: ReturnType<typeof vi.fn>
    }
  }
}

function resetMocks() {
  vi.clearAllMocks()
  vi.mocked(getTeamMemberIds).mockResolvedValue([])
  mockedDb().__tx.user.count.mockImplementation(async ({ where }) => where.id.in.length)
  mockedDb().__tx.meetingSchedule.create.mockResolvedValue({ ...nearFutureSchedule })
  mockedDb().__tx.meetingSchedule.findFirst.mockResolvedValue({ ...nearFutureSchedule })
  mockedDb().__tx.meetingSchedule.update.mockResolvedValue({ ...nearFutureSchedule })
  mockedDb().meetingSchedule.findFirst.mockResolvedValue({ ...nearFutureSchedule })
  mockedDb().meetingSchedule.findMany.mockResolvedValue([{ ...nearFutureSchedule }])
  mockedDb().team.findMany.mockImplementation(async ({ where }) =>
    where.id.in.map((id: string) => ({ id })),
  )
  mockedDb().meeting.findUnique.mockResolvedValue(null)
  mockedDb().meeting.findMany.mockResolvedValue([])
}

describe('meeting schedule immediate occurrence generation', () => {
  beforeEach(() => {
    resetMocks()
    vi.setSystemTime(new Date('2026-07-02T12:33:00.000Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('creates today generated meeting immediately after creating a near-future active schedule', async () => {
    await createMeetingSchedule({ input: input as never, createdById: 'owner-1' })

    expect(mockedDb().meetingSchedule.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'schedule-soon',
          deletedAt: null,
          isActive: true,
        }),
      }),
    )
    expect(mockedDb().meeting.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        scheduleId: 'schedule-soon',
        scheduleOccurrenceDate: '2026-07-02',
        scheduleOccurrenceKey: 'schedule-soon:2026-07-02:17:38',
        startTime: new Date('2026-07-02T12:38:00.000Z'),
        endTime: new Date('2026-07-02T13:08:00.000Z'),
      }),
    })
  })

  it('creates today generated meeting immediately after updating a near-future active schedule', async () => {
    await updateMeetingSchedule({
      id: 'schedule-soon',
      input: { startTimeLocal: '17:38' },
      userId: 'owner-1',
      role: 'OWNER',
    })

    expect(mockedDb().meetingSchedule.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'schedule-soon',
          deletedAt: null,
          isActive: true,
        }),
      }),
    )
    expect(mockedDb().meeting.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        scheduleId: 'schedule-soon',
        scheduleOccurrenceDate: '2026-07-02',
        scheduleOccurrenceKey: 'schedule-soon:2026-07-02:17:38',
      }),
    })
  })
})
