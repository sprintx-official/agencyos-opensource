import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '../../shared/lib/prisma'
import { startScheduledMeetingHuddleRing } from './scheduled-huddle.service'

const ioEmitMock = vi.fn()
const ioMock = { to: vi.fn(() => ({ emit: ioEmitMock })) }
const ringUserIdsMock = vi.fn()
const emitHuddleStartedMessageMock = vi.fn()

vi.mock('../../shared/lib/prisma', () => ({
  prisma: {
    meeting: { findFirst: vi.fn() },
    huddle: { findFirst: vi.fn(), create: vi.fn(), update: vi.fn() },
    conversationMember: { createMany: vi.fn() },
    huddleRecipient: { findMany: vi.fn() },
  },
}))

vi.mock('../../shared/socket', () => ({
  getIO: () => ioMock,
}))

vi.mock('../calls/calls.service', () => ({
  emitHuddleStartedMessage: (...args: unknown[]) => emitHuddleStartedMessageMock(...args),
}))

vi.mock('../../shared/socket/call-broadcast', () => ({
  ringUserIds: (...args: unknown[]) => ringUserIdsMock(...args),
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
  huddleConversationId: 'conversation-1',
  createdById: 'owner-1',
  createdBy: {
    id: 'owner-1',
    firstName: 'Olivia',
    lastName: 'Owner',
    avatarUrl: 'avatar-key',
  },
  schedule: { createdById: 'owner-1', isActive: true, deletedAt: null },
  huddleConversation: { type: 'CHANNEL', projectId: null, accountId: null },
  attendees: [{ userId: 'user-1' }],
}

describe('startScheduledMeetingHuddleRing', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    ioMock.to.mockReturnValue({ emit: ioEmitMock })
    vi.mocked(prisma.conversationMember.createMany).mockResolvedValue({ count: 0 } as never)
    vi.mocked(prisma.huddleRecipient.findMany).mockResolvedValue([])
    vi.mocked(prisma.huddle.update).mockResolvedValue({} as never)
    ringUserIdsMock.mockResolvedValue(0)
    emitHuddleStartedMessageMock.mockResolvedValue(true)
  })

  it('creates an auto-record scheduled huddle and rings attendees plus the creator', async () => {
    vi.mocked(prisma.meeting.findFirst).mockResolvedValue({
      ...scheduledMeeting,
      attendees: [{ userId: 'user-1' }, { userId: 'owner-1' }],
    } as never)
    vi.mocked(prisma.huddle.findFirst).mockResolvedValue(null)
    vi.mocked(prisma.huddle.create).mockResolvedValue({
      id: 'huddle-created',
      conversationId: 'conversation-1',
      startedAt: new Date('2026-07-01T06:00:00.000Z'),
      startedById: 'owner-1',
    } as never)
    ringUserIdsMock.mockResolvedValue(2)

    await expect(
      startScheduledMeetingHuddleRing({
        meetingId: 'meeting-1',
        now: new Date('2026-07-01T06:00:00.000Z'),
      }),
    ).resolves.toEqual({
      checked: true,
      conversationId: 'conversation-1',
      huddleId: 'huddle-created',
      created: true,
      ringed: 2,
    })

    expect(prisma.conversationMember.createMany).toHaveBeenCalledWith({
      data: [
        { conversationId: 'conversation-1', userId: 'owner-1', addedById: 'owner-1' },
        { conversationId: 'conversation-1', userId: 'user-1', addedById: 'owner-1' },
      ],
      skipDuplicates: true,
    })
    expect(prisma.huddle.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          id: 'huddle-created',
          conversationId: 'conversation-1',
          startedById: 'owner-1',
          meetingId: 'meeting-1',
          autoRecord: true,
        }),
      }),
    )
    expect(ringUserIdsMock).toHaveBeenCalledWith(
      ioMock,
      ['owner-1', 'user-1'],
      expect.objectContaining({
        huddleId: 'huddle-created',
        conversationId: 'conversation-1',
        conversationName: 'Daily Opening',
        meetingId: 'meeting-1',
        startedBy: {
          id: 'owner-1',
          name: 'Olivia Owner',
          avatarUrl: 'signed:avatar-key',
        },
      }),
    )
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
      startedById: 'owner-1',
    })
    expect(ioMock.to).toHaveBeenCalledWith('conversation:conversation-1')
    expect(ioEmitMock).toHaveBeenCalledWith('call:started', {
      huddle: {
        id: 'huddle-created',
        conversationId: 'conversation-1',
        startedAt: new Date('2026-07-01T06:00:00.000Z'),
        startedById: 'owner-1',
      },
    })
    expect(prisma.huddle.update).toHaveBeenCalledWith({
      where: { id: 'huddle-created' },
      data: { startSideEffectsAttemptedAt: expect.any(Date) },
    })
  })

  it('does not re-ring scheduled recipients already attached to the huddle', async () => {
    vi.mocked(prisma.meeting.findFirst).mockResolvedValue(scheduledMeeting as never)
    vi.mocked(prisma.huddle.findFirst).mockResolvedValue({
      id: 'huddle-1',
      conversationId: 'conversation-1',
      startedAt: new Date('2026-07-01T06:00:00.000Z'),
      startedById: 'owner-1',
    } as never)
    vi.mocked(prisma.huddleRecipient.findMany).mockResolvedValue([{ userId: 'owner-1' }] as never)
    ringUserIdsMock.mockResolvedValue(1)

    await expect(
      startScheduledMeetingHuddleRing({
        meetingId: 'meeting-1',
        now: new Date('2026-07-01T06:00:00.000Z'),
      }),
    ).resolves.toEqual({
      checked: true,
      conversationId: 'conversation-1',
      huddleId: 'huddle-1',
      created: false,
      ringed: 1,
    })

    expect(prisma.huddle.create).not.toHaveBeenCalled()
    expect(emitHuddleStartedMessageMock).not.toHaveBeenCalled()
    expect(ringUserIdsMock).toHaveBeenCalledWith(
      ioMock,
      ['user-1'],
      expect.objectContaining({
        huddleId: 'huddle-1',
        meetingId: 'meeting-1',
      }),
    )
  })
})
