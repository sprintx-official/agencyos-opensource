import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '../../shared/lib/prisma'
import { ensureScheduledMeetingHuddle } from './scheduled-huddle.service'

const ioMock = { to: vi.fn(() => ({ emit: vi.fn() })) }
const ringUserIdsMock = vi.fn()
const emitHuddleStartedMessageMock = vi.fn()

vi.mock('../../shared/lib/prisma', () => ({
  prisma: {
    meeting: { findFirst: vi.fn() },
    huddle: { findFirst: vi.fn(), create: vi.fn(), update: vi.fn() },
    conversationMember: { upsert: vi.fn(), createMany: vi.fn() },
    huddleRecipient: { findMany: vi.fn() },
    user: { findUnique: vi.fn() },
  },
}))

vi.mock('../../shared/socket', () => ({
  getIO: () => ioMock,
}))

vi.mock('../../shared/socket/call-broadcast', () => ({
  ringUserIds: (...args: unknown[]) => ringUserIdsMock(...args),
}))

vi.mock('../calls/calls.service', () => ({
  emitHuddleStartedMessage: (...args: unknown[]) => emitHuddleStartedMessageMock(...args),
}))

vi.mock('../../shared/lib/avatar', () => ({
  signAvatarUrl: vi.fn(async (value: string | null) => (value ? `signed:${value}` : null)),
}))

vi.mock('node:crypto', () => ({
  randomUUID: vi.fn(() => 'huddle-created'),
}))

const scheduledMeeting = {
  id: 'meeting-1',
  title: 'Daily Opening',
  scheduleId: 'schedule-1',
  startTime: new Date(Date.now() - 5 * 60 * 1000),
  endTime: new Date(Date.now() + 25 * 60 * 1000),
  huddleConversationId: 'conversation-1',
  createdById: 'owner-1',
  huddleConversation: { type: 'CHANNEL', projectId: null, accountId: null },
  schedule: { createdById: 'owner-1', isActive: true, deletedAt: null },
  attendees: [{ userId: 'user-1' }],
}

describe('ensureScheduledMeetingHuddle', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(prisma.conversationMember.upsert).mockResolvedValue({} as never)
    vi.mocked(prisma.conversationMember.createMany).mockResolvedValue({ count: 0 } as never)
    vi.mocked(prisma.huddleRecipient.findMany).mockResolvedValue([])
    vi.mocked(prisma.huddle.update).mockResolvedValue({} as never)
    vi.mocked(prisma.user.findUnique).mockResolvedValue({
      id: 'user-1',
      firstName: 'Uma',
      lastName: 'User',
      avatarUrl: 'user-avatar',
    } as never)
    ringUserIdsMock.mockResolvedValue(0)
    emitHuddleStartedMessageMock.mockResolvedValue(true)
  })

  it('rejects non-scheduled meetings', async () => {
    vi.mocked(prisma.meeting.findFirst).mockResolvedValue({
      id: 'meeting-1',
      scheduleId: null,
    } as never)

    await expect(
      ensureScheduledMeetingHuddle({
        meetingId: 'meeting-1',
        userId: 'user-1',
        role: 'BUILDER',
      }),
    ).rejects.toThrow('Scheduled meeting not found')
  })

  it('returns an existing active huddle for the meeting', async () => {
    vi.mocked(prisma.meeting.findFirst).mockResolvedValue(scheduledMeeting as never)
    vi.mocked(prisma.huddle.findFirst).mockResolvedValue({
      id: 'huddle-1',
      conversationId: 'conversation-1',
    } as never)

    await expect(
      ensureScheduledMeetingHuddle({
        meetingId: 'meeting-1',
        userId: 'user-1',
        role: 'BUILDER',
      }),
    ).resolves.toEqual({ conversationId: 'conversation-1', huddleId: 'huddle-1' })
    expect(prisma.conversationMember.upsert).toHaveBeenCalledWith({
      where: {
        conversationId_userId: {
          conversationId: 'conversation-1',
          userId: 'user-1',
        },
      },
      update: {},
      create: {
        conversationId: 'conversation-1',
        userId: 'user-1',
        addedById: 'owner-1',
      },
    })
  })

  it('creates an auto-record huddle for an eligible attendee', async () => {
    vi.mocked(prisma.meeting.findFirst).mockResolvedValue(scheduledMeeting as never)
    vi.mocked(prisma.huddle.findFirst).mockResolvedValue(null)
    vi.mocked(prisma.huddle.create).mockResolvedValue({
      id: 'huddle-created',
      conversationId: 'conversation-1',
      startedAt: new Date('2026-07-01T06:00:00.000Z'),
      startedById: 'owner-1',
    } as never)

    const result = await ensureScheduledMeetingHuddle({
      meetingId: 'meeting-1',
      userId: 'user-1',
      role: 'BUILDER',
    })

    expect(result).toEqual({ conversationId: 'conversation-1', huddleId: 'huddle-created' })
    expect(prisma.huddle.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          id: 'huddle-created',
          conversationId: 'conversation-1',
          meetingId: 'meeting-1',
          autoRecord: true,
        }),
      }),
    )
  })

  it('rings selected participants except the starter when manual join creates the huddle', async () => {
    vi.mocked(prisma.meeting.findFirst).mockResolvedValue({
      ...scheduledMeeting,
      attendees: [{ userId: 'user-1' }, { userId: 'user-2' }],
    } as never)
    vi.mocked(prisma.huddle.findFirst).mockResolvedValue(null)
    vi.mocked(prisma.huddle.create).mockResolvedValue({
      id: 'huddle-created',
      conversationId: 'conversation-1',
      startedAt: new Date('2026-07-01T06:00:00.000Z'),
      startedById: 'user-1',
    } as never)
    ringUserIdsMock.mockResolvedValue(2)

    await expect(
      ensureScheduledMeetingHuddle({
        meetingId: 'meeting-1',
        userId: 'user-1',
        role: 'BUILDER',
      }),
    ).resolves.toEqual({ conversationId: 'conversation-1', huddleId: 'huddle-created' })

    expect(prisma.conversationMember.createMany).toHaveBeenCalledWith({
      data: [
        { conversationId: 'conversation-1', userId: 'owner-1', addedById: 'owner-1' },
        { conversationId: 'conversation-1', userId: 'user-2', addedById: 'owner-1' },
      ],
      skipDuplicates: true,
    })
    expect(emitHuddleStartedMessageMock).toHaveBeenCalledWith({
      huddle: {
        id: 'huddle-created',
        conversationId: 'conversation-1',
        startedAt: new Date('2026-07-01T06:00:00.000Z'),
      },
      conversation: {
        type: 'CHANNEL',
        projectId: null,
        accountId: null,
      },
      startedById: 'user-1',
    })
    expect(ringUserIdsMock).toHaveBeenCalledWith(
      ioMock,
      ['owner-1', 'user-2'],
      expect.objectContaining({
        huddleId: 'huddle-created',
        conversationId: 'conversation-1',
        conversationName: 'Daily Opening',
        meetingId: 'meeting-1',
        startedBy: {
          id: 'user-1',
          name: 'Uma User',
          avatarUrl: 'signed:user-avatar',
        },
      }),
    )
  })

  it('rejects occurrences whose parent schedule is inactive or deleted', async () => {
    vi.mocked(prisma.meeting.findFirst).mockResolvedValue({
      ...scheduledMeeting,
      schedule: { createdById: 'owner-1', isActive: false, deletedAt: null },
    } as never)

    await expect(
      ensureScheduledMeetingHuddle({
        meetingId: 'meeting-1',
        userId: 'user-1',
        role: 'BUILDER',
      }),
    ).rejects.toThrow('Scheduled meeting not found')

    vi.mocked(prisma.meeting.findFirst).mockResolvedValue({
      ...scheduledMeeting,
      schedule: {
        createdById: 'owner-1',
        isActive: true,
        deletedAt: new Date('2026-07-01T00:00:00.000Z'),
      },
    } as never)

    await expect(
      ensureScheduledMeetingHuddle({
        meetingId: 'meeting-1',
        userId: 'user-1',
        role: 'BUILDER',
      }),
    ).rejects.toThrow('Scheduled meeting not found')
  })

  it('rejects scheduled huddle joins before the join window or after the end time', async () => {
    vi.mocked(prisma.meeting.findFirst).mockResolvedValue({
      ...scheduledMeeting,
      startTime: new Date(Date.now() + 60 * 60 * 1000),
      endTime: new Date(Date.now() + 90 * 60 * 1000),
    } as never)

    await expect(
      ensureScheduledMeetingHuddle({
        meetingId: 'meeting-1',
        userId: 'user-1',
        role: 'BUILDER',
      }),
    ).rejects.toThrow('Scheduled meeting not found')

    vi.mocked(prisma.meeting.findFirst).mockResolvedValue({
      ...scheduledMeeting,
      startTime: new Date(Date.now() - 60 * 60 * 1000),
      endTime: new Date(Date.now() - 30 * 60 * 1000),
    } as never)

    await expect(
      ensureScheduledMeetingHuddle({
        meetingId: 'meeting-1',
        userId: 'user-1',
        role: 'BUILDER',
      }),
    ).rejects.toThrow('Scheduled meeting not found')
  })

  it('adds an eligible HR schedule creator to the huddle conversation before returning IDs', async () => {
    vi.mocked(prisma.meeting.findFirst).mockResolvedValue({
      ...scheduledMeeting,
      createdById: 'owner-1',
      schedule: { createdById: 'hr-1', isActive: true, deletedAt: null },
      attendees: [],
    } as never)
    vi.mocked(prisma.huddle.findFirst).mockResolvedValue({
      id: 'huddle-1',
      conversationId: 'conversation-1',
    } as never)

    await expect(
      ensureScheduledMeetingHuddle({
        meetingId: 'meeting-1',
        userId: 'hr-1',
        role: 'HR',
      }),
    ).resolves.toEqual({ conversationId: 'conversation-1', huddleId: 'huddle-1' })

    expect(prisma.conversationMember.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: {
          conversationId: 'conversation-1',
          userId: 'hr-1',
          addedById: 'hr-1',
        },
      }),
    )
  })

  it('reuses the active huddle when concurrent creation hits the meeting unique constraint', async () => {
    vi.mocked(prisma.meeting.findFirst).mockResolvedValue(scheduledMeeting as never)
    vi.mocked(prisma.huddle.findFirst)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        id: 'huddle-race-winner',
        conversationId: 'conversation-1',
      } as never)
    vi.mocked(prisma.huddle.create).mockRejectedValue({ code: 'P2002' })

    await expect(
      ensureScheduledMeetingHuddle({
        meetingId: 'meeting-1',
        userId: 'user-1',
        role: 'BUILDER',
      }),
    ).resolves.toEqual({ conversationId: 'conversation-1', huddleId: 'huddle-race-winner' })
  })

  it('returns a stable ended error when the scheduled occurrence huddle already ended', async () => {
    vi.mocked(prisma.meeting.findFirst).mockResolvedValue(scheduledMeeting as never)
    vi.mocked(prisma.huddle.findFirst)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'ended-huddle' } as never)

    await expect(
      ensureScheduledMeetingHuddle({
        meetingId: 'meeting-1',
        userId: 'user-1',
        role: 'BUILDER',
      }),
    ).rejects.toMatchObject({ code: 'HUDDLE_ENDED' })
    expect(prisma.huddle.create).not.toHaveBeenCalled()
  })

  it('maps a unique race to ended when the existing huddle is no longer active', async () => {
    vi.mocked(prisma.meeting.findFirst).mockResolvedValue(scheduledMeeting as never)
    vi.mocked(prisma.huddle.findFirst)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'ended-huddle' } as never)
    vi.mocked(prisma.huddle.create).mockRejectedValue({ code: 'P2002' })

    await expect(
      ensureScheduledMeetingHuddle({
        meetingId: 'meeting-1',
        userId: 'user-1',
        role: 'BUILDER',
      }),
    ).rejects.toMatchObject({ code: 'HUDDLE_ENDED' })
  })

  it('rejects users who are not scheduled attendees or owners', async () => {
    vi.mocked(prisma.meeting.findFirst).mockResolvedValue(scheduledMeeting as never)

    await expect(
      ensureScheduledMeetingHuddle({
        meetingId: 'meeting-1',
        userId: 'user-2',
        role: 'BUILDER',
      }),
    ).rejects.toThrow('Not authorised for this meeting')
  })
})
