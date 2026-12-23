import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '../../shared/lib/prisma'
import { getTeamMemberIds } from '../teams/teams.service'
import { createMeetingSchedule, ScheduleTeamError } from './meeting-schedules.service'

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

const createInput = {
  title: ' Daily Opening ',
  meetingType: 'TEAM_MEETING',
  sessionLabel: 'Opening',
  agendaText: '',
  timezone: 'Asia/Karachi',
  startDate: '2026-07-01',
  endDate: '',
  startTimeLocal: '11:00',
  durationMinutes: 30,
  workingDays: [5, 1, 1],
  teamId: '',
  participantUserIds: ['user-1', 'user-2'],
  isActive: true,
}

vi.mock('../../shared/lib/prisma', () => {
  const tx = {
    conversation: { create: vi.fn(async () => ({ id: 'conversation-1' })) },
    meetingSchedule: {
      create: vi.fn(async ({ data }) => ({ ...scheduleRow, ...data })),
    },
    user: { count: vi.fn(async () => 2) },
  }
  return {
    prisma: {
      __tx: tx,
      $transaction: vi.fn(async (fn) => fn(tx)),
      team: {
        findFirst: vi.fn(async () => ({ id: 'team-1' })),
        findMany: vi.fn(async ({ where }) => where.id.in.map((id: string) => ({ id }))),
      },
    },
  }
})

vi.mock('./meeting-schedule-occurrences.service', () => ({
  buildOccurrenceKey: vi.fn(),
  dateRange: vi.fn(),
  generateMeetingScheduleOccurrences: vi.fn(),
  localDateTimeToUtc: vi.fn(),
  shouldGenerateOnDate: vi.fn(),
}))

vi.mock('../teams/teams.service', () => ({
  getTeamMemberIds: vi.fn(async () => []),
}))

function mockedDb() {
  return prisma as unknown as {
    __tx: {
      user: { count: ReturnType<typeof vi.fn> }
      conversation: { create: ReturnType<typeof vi.fn> }
      meetingSchedule: { create: ReturnType<typeof vi.fn> }
    }
    team: { findFirst: ReturnType<typeof vi.fn>; findMany: ReturnType<typeof vi.fn> }
  }
}

describe('meeting schedule creation', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(getTeamMemberIds).mockResolvedValue([])
    mockedDb().__tx.user.count.mockImplementation(async ({ where }) => where.id.in.length)
    mockedDb().team.findFirst.mockResolvedValue({ id: 'team-1' })
    mockedDb().team.findMany.mockImplementation(async ({ where }) =>
      where.id.in.map((id: string) => ({ id })),
    )
  })

  it('creates a backing conversation and schedule participants', async () => {
    await createMeetingSchedule({ input: createInput as never, createdById: 'owner-1' })

    expect(prisma.$transaction).toHaveBeenCalledOnce()
    expect(mockedDb().__tx.conversation.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          type: 'CHANNEL',
          title: 'Daily Opening',
          members: {
            create: [
              { userId: 'user-1', addedById: 'owner-1' },
              { userId: 'user-2', addedById: 'owner-1' },
              { userId: 'owner-1', addedById: 'owner-1' },
            ],
          },
        }),
      }),
    )
    expect(mockedDb().__tx.meetingSchedule.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          participants: {
            create: [{ userId: 'user-1' }, { userId: 'user-2' }],
          },
        }),
      }),
    )
  })

  it('merges team members with direct participants when creating a schedule', async () => {
    vi.mocked(getTeamMemberIds).mockResolvedValue(['lead-1', 'user-1'])

    await createMeetingSchedule({
      input: { ...createInput, teamId: 'team-1', participantUserIds: ['user-1'] } as never,
      createdById: 'owner-1',
    })

    expect(mockedDb().__tx.user.count).toHaveBeenCalledWith({
      where: {
        id: { in: ['lead-1', 'user-1'] },
        status: 'ACTIVE',
        role: { in: ['OWNER', 'HR', 'BD', 'BD_MANAGER', 'BD_INTERN', 'BUILDER'] },
        deletedAt: null,
      },
    })
  })

  it('merges multiple team members and stores selected schedule teams', async () => {
    vi.mocked(getTeamMemberIds)
      .mockResolvedValueOnce(['lead-1', 'user-1'])
      .mockResolvedValueOnce(['lead-2', 'user-2'])

    await createMeetingSchedule({
      input: {
        ...createInput,
        teamId: null,
        teamIds: ['team-1', 'team-2'],
        participantUserIds: ['user-3'],
      } as never,
      createdById: 'owner-1',
    })

    expect(getTeamMemberIds).toHaveBeenCalledWith('team-1')
    expect(getTeamMemberIds).toHaveBeenCalledWith('team-2')
    expect(mockedDb().__tx.meetingSchedule.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          teamId: 'team-1',
          teams: {
            create: [{ teamId: 'team-1' }, { teamId: 'team-2' }],
          },
          participants: {
            create: [
              { userId: 'lead-1' },
              { userId: 'user-1' },
              { userId: 'lead-2' },
              { userId: 'user-2' },
              { userId: 'user-3' },
            ],
          },
        }),
      }),
    )
  })

  it('rejects invalid teams before writing schedules', async () => {
    mockedDb().team.findMany.mockResolvedValue([])

    await expect(
      createMeetingSchedule({
        input: { ...createInput, teamId: 'team-missing', participantUserIds: ['user-1'] } as never,
        createdById: 'owner-1',
      }),
    ).rejects.toThrow(ScheduleTeamError)
    expect(mockedDb().__tx.meetingSchedule.create).not.toHaveBeenCalled()
  })
})
