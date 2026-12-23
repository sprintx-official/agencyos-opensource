import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '../../shared/lib/prisma'
import { ringConversationMembers } from '../../shared/socket/call-broadcast'
import {
  endScheduledHuddlesPastEndTime,
  reconcileStaleHuddles,
  repairMissingHuddleStartedMessages,
  repairMissingHuddleStartSideEffects,
} from './calls.sweeper'
import { countStandardParticipants } from './calls.livekit-client'
import { emitHuddleStartedMessage, endHuddle } from './calls.service'
import { reconcileRecordingEgresses } from './calls.recording-finalize.service'

const mocks = vi.hoisted(() => ({
  countStandardParticipants: vi.fn(),
}))

vi.mock('../../shared/lib/prisma', () => ({
  prisma: {
    huddle: {
      findMany: vi.fn(),
      update: vi.fn(),
    },
  },
}))

vi.mock('./calls.livekit-client', () => ({
  isCallsEnabled: true,
  countStandardParticipants: mocks.countStandardParticipants,
}))

vi.mock('./calls.service', () => ({
  endHuddle: vi.fn(),
  emitHuddleStartedMessage: vi.fn(async () => true),
  shouldRingHuddleConversation: (type: string) => type === 'DIRECT',
}))

vi.mock('./calls.recording-finalize.service', () => ({
  reconcileRecordingEgresses: vi.fn(async () => ({ checked: 0, finalized: 0 })),
}))

vi.mock('./calls.incoming.service', () => ({
  markStaleRingingMissed: vi.fn(async () => undefined),
}))

vi.mock('../../shared/socket/index', () => ({
  getIO: vi.fn(() => ({ to: vi.fn() })),
}))

vi.mock('../../shared/socket/call-broadcast', () => ({
  ringConversationMembers: vi.fn(async () => 1),
}))

vi.mock('../../shared/lib/avatar', () => ({
  signAvatarUrl: vi.fn(async (url: string | null) => (url ? `signed:${url}` : null)),
}))

vi.mock('../../shared/lib/logger', () => ({
  logger: {
    error: vi.fn(),
    info: vi.fn(),
  },
}))

describe('reconcileStaleHuddles', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('repairs direct huddles that were created without ringing recipients', async () => {
    vi.mocked(prisma.huddle.findMany).mockResolvedValue([
      {
        id: 'huddle-1',
        callKind: 'AUDIO',
        conversationId: 'conversation-1',
        startedById: 'starter-1',
        startedAt: new Date(Date.now() - 30_000),
        conversation: {
          id: 'conversation-1',
          title: 'Ada Lovelace',
          projectId: null,
          accountId: null,
          type: 'DIRECT',
          deletedAt: null,
          project: null,
        },
        startedBy: {
          id: 'starter-1',
          firstName: 'Ada',
          lastName: 'Lovelace',
          avatarUrl: 'avatar.png',
        },
      },
    ])

    const result = await repairMissingHuddleStartSideEffects()

    expect(result).toEqual({ repaired: 1 })
    expect(prisma.huddle.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          status: 'ACTIVE',
          startedAt: { lt: expect.any(Date) },
          startSideEffectsAttemptedAt: null,
          recipients: { none: {} },
          conversation: { deletedAt: null },
        },
        take: 50,
      }),
    )
    expect(ringConversationMembers).toHaveBeenCalledWith(
      expect.anything(),
      {
        id: 'conversation-1',
        type: 'DIRECT',
        projectId: null,
        accountId: null,
        deletedAt: null,
      },
      { title: 'Ada Lovelace', projectName: null },
      {
        huddleId: 'huddle-1',
        conversationId: 'conversation-1',
        callKind: 'audio',
        projectId: null,
        startedBy: {
          id: 'starter-1',
          name: 'Ada Lovelace',
          avatarUrl: 'signed:avatar.png',
        },
      },
      'starter-1',
    )
    expect(prisma.huddle.update).toHaveBeenCalledWith({
      where: { id: 'huddle-1' },
      data: { startSideEffectsAttemptedAt: expect.any(Date) },
    })
  })

  it('marks passive project huddle side effects attempted without ringing members', async () => {
    vi.mocked(prisma.huddle.findMany).mockResolvedValue([
      {
        id: 'huddle-1',
        callKind: 'AUDIO',
        conversationId: 'conversation-1',
        startedById: 'starter-1',
        startedAt: new Date(Date.now() - 30_000),
        conversation: {
          id: 'conversation-1',
          title: 'Design review',
          projectId: 'project-1',
          accountId: null,
          type: 'PROJECT_CHAT',
          deletedAt: null,
          project: { name: 'Project Alpha' },
        },
        startedBy: {
          id: 'starter-1',
          firstName: 'Ada',
          lastName: 'Lovelace',
          avatarUrl: 'avatar.png',
        },
      },
    ])

    const result = await repairMissingHuddleStartSideEffects()

    expect(result).toEqual({ repaired: 0 })
    expect(ringConversationMembers).not.toHaveBeenCalled()
    expect(prisma.huddle.update).toHaveBeenCalledWith({
      where: { id: 'huddle-1' },
      data: { startSideEffectsAttemptedAt: expect.any(Date) },
    })
  })

  it('marks no-target huddles as attempted without counting them as repaired', async () => {
    vi.mocked(ringConversationMembers).mockResolvedValueOnce(0)
    vi.mocked(prisma.huddle.findMany).mockResolvedValue([
      {
        id: 'huddle-1',
        callKind: 'AUDIO',
        conversationId: 'conversation-1',
        startedById: 'starter-1',
        startedAt: new Date(Date.now() - 30_000),
        conversation: {
          id: 'conversation-1',
          title: 'Solo room',
          projectId: null,
          accountId: null,
          type: 'DIRECT',
          deletedAt: null,
          project: null,
        },
        startedBy: {
          id: 'starter-1',
          firstName: 'Ada',
          lastName: 'Lovelace',
          avatarUrl: null,
        },
      },
    ])

    const result = await repairMissingHuddleStartSideEffects()

    expect(result).toEqual({ repaired: 0 })
    expect(ringConversationMembers).toHaveBeenCalledTimes(1)
    expect(prisma.huddle.update).toHaveBeenCalledWith({
      where: { id: 'huddle-1' },
      data: { startSideEffectsAttemptedAt: expect.any(Date) },
    })
  })

  it('repairs active huddles that are missing their huddle started timeline message', async () => {
    const startedAt = new Date(Date.now() - 30_000)
    vi.mocked(prisma.huddle.findMany).mockResolvedValue([
      {
        id: 'huddle-1',
        conversationId: 'conversation-1',
        startedById: 'starter-1',
        startedAt,
        conversation: {
          type: 'DIRECT',
          projectId: null,
          accountId: 'account-1',
        },
      },
    ])

    const result = await repairMissingHuddleStartedMessages()

    expect(result).toEqual({ created: 1 })
    expect(prisma.huddle.findMany).toHaveBeenCalledWith({
      where: {
        status: 'ACTIVE',
        startedAt: { lt: expect.any(Date) },
        conversation: { deletedAt: null },
      },
      take: 50,
      select: {
        id: true,
        conversationId: true,
        startedAt: true,
        startedById: true,
        conversation: {
          select: {
            type: true,
            projectId: true,
            accountId: true,
          },
        },
      },
    })
    expect(emitHuddleStartedMessage).toHaveBeenCalledWith({
      huddle: {
        id: 'huddle-1',
        conversationId: 'conversation-1',
        startedAt,
      },
      conversation: {
        type: 'DIRECT',
        projectId: null,
        accountId: 'account-1',
      },
      startedById: 'starter-1',
    })
  })

  it('ends old active huddles when LiveKit no longer has participants, even if DB sessions are still open', async () => {
    vi.mocked(prisma.huddle.findMany)
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ id: 'huddle-1', livekitRoom: 'room-1' }])
    mocks.countStandardParticipants.mockResolvedValue(0)

    const result = await reconcileStaleHuddles()

    expect(result).toEqual({ ended: 1 })
    expect(prisma.huddle.findMany).toHaveBeenCalledWith({
      where: {
        status: 'ACTIVE',
        OR: [
          { startedAt: { lt: expect.any(Date) } },
          { startedAt: { lt: expect.any(Date) }, sessions: { some: {} } },
        ],
      },
      take: 50,
      select: { id: true, livekitRoom: true },
    })
    expect(vi.mocked(countStandardParticipants)).toHaveBeenCalledWith('room-1')
    expect(endHuddle).toHaveBeenCalledWith('huddle-1')
  })

  it('keeps old active huddles while a standard participant is still in the room', async () => {
    vi.mocked(prisma.huddle.findMany)
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ id: 'huddle-1', livekitRoom: 'room-1' }])
    mocks.countStandardParticipants.mockResolvedValue(2)

    const result = await reconcileStaleHuddles()

    expect(result).toEqual({ ended: 0 })
    expect(endHuddle).not.toHaveBeenCalled()
  })

  it('keeps an old active huddle when the LiveKit presence lookup fails', async () => {
    vi.mocked(prisma.huddle.findMany)
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ id: 'huddle-1', livekitRoom: 'room-1' }])
    mocks.countStandardParticipants.mockResolvedValue(null)

    const result = await reconcileStaleHuddles()

    expect(result).toEqual({ ended: 0 })
    expect(endHuddle).not.toHaveBeenCalled()
  })

  it('reconciles stale recording egresses from the sweeper cron', async () => {
    vi.mocked(prisma.huddle.findMany).mockResolvedValue([])

    await reconcileStaleHuddles()

    expect(reconcileRecordingEgresses).toHaveBeenCalled()
  })
})

describe('endScheduledHuddlesPastEndTime', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('ends active scheduled huddles once their meeting end time has passed', async () => {
    vi.mocked(prisma.huddle.findMany).mockResolvedValue([{ id: 'huddle-1' }, { id: 'huddle-2' }])

    const result = await endScheduledHuddlesPastEndTime(new Date('2026-06-15T12:00:00.000Z'))

    expect(result).toEqual({ ended: 2 })
    expect(prisma.huddle.findMany).toHaveBeenCalledWith({
      where: {
        status: 'ACTIVE',
        meeting: {
          scheduleId: { not: null },
          endTime: { lte: expect.any(Date) },
          deletedAt: null,
        },
      },
      take: 50,
      select: { id: true },
    })
    expect(endHuddle).toHaveBeenCalledWith('huddle-1')
    expect(endHuddle).toHaveBeenCalledWith('huddle-2')
  })

  it('does not end anything when no scheduled huddle has reached its end time', async () => {
    vi.mocked(prisma.huddle.findMany).mockResolvedValue([])

    const result = await endScheduledHuddlesPastEndTime()

    expect(result).toEqual({ ended: 0 })
    expect(endHuddle).not.toHaveBeenCalled()
  })

  it('keeps processing when one scheduled huddle fails to end', async () => {
    vi.mocked(prisma.huddle.findMany).mockResolvedValue([{ id: 'huddle-1' }, { id: 'huddle-2' }])
    vi.mocked(endHuddle).mockRejectedValueOnce(new Error('boom'))

    const result = await endScheduledHuddlesPastEndTime()

    expect(result).toEqual({ ended: 1 })
    expect(endHuddle).toHaveBeenCalledTimes(2)
  })
})
