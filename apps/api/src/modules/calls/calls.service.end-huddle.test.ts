import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mocks, applyDefaultMocks } from './calls.service.test-support'
import { prisma } from '../../shared/lib/prisma'
import { countStandardParticipants, deleteRoom, stopEgress } from './calls.livekit-client'
import { ensureHuddleStartedMessage, markHuddleStartedMessageEnded } from './calls.huddle-state'
import { endHuddle } from './calls.service'
import { notifyMissedCall } from './calls.missed-notify'

describe('calls service lifecycle reliability - endHuddle', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    applyDefaultMocks()
  })

  it('does not call LiveKit stop when ending a huddle with recording still starting', async () => {
    vi.mocked(prisma.huddle.findUnique).mockResolvedValue({
      id: 'huddle-1',
      conversationId: 'conversation-1',
      startedById: 'user-1',
      livekitRoom: 'room-1',
      status: 'ACTIVE',
      startedAt: new Date('2026-06-15T12:00:00.000Z'),
      endedAt: null,
      meetingId: null,
      recordingEgressId: 'pending:claim-1',
      conversation: {
        id: 'conversation-1',
        title: 'General',
        projectId: null,
        accountId: null,
        type: 'DIRECT',
        members: [{ userId: 'user-1' }],
        project: null,
      },
    })

    await endHuddle('huddle-1')

    expect(stopEgress).not.toHaveBeenCalled()
    expect(deleteRoom).not.toHaveBeenCalled()
    expect(mocks.txHuddleUpdateMany).toHaveBeenCalledWith({
      where: { id: 'huddle-1', status: { not: 'ENDED' } },
      data: { status: 'ENDED', endedAt: expect.any(Date) },
    })
  })

  it('notifies recipients who were still ringing when the huddle ended', async () => {
    mocks.txHuddleRecipientFindMany.mockResolvedValue([{ userId: 'user-2' }, { userId: 'user-3' }])
    vi.mocked(prisma.huddle.findUnique).mockResolvedValue({
      id: 'huddle-1',
      conversationId: 'conversation-1',
      startedById: 'user-1',
      livekitRoom: 'room-1',
      status: 'ACTIVE',
      startedAt: new Date('2026-06-15T12:00:00.000Z'),
      endedAt: null,
      meetingId: null,
      recordingEgressId: null,
      conversation: {
        id: 'conversation-1',
        title: 'General',
        projectId: null,
        accountId: null,
        type: 'DIRECT',
        members: [{ userId: 'user-1' }],
        project: null,
      },
    })

    await endHuddle('huddle-1')

    expect(notifyMissedCall).toHaveBeenCalledWith('huddle-1', ['user-2', 'user-3'])
  })

  it('closes the LiveKit room so a live recording egress finalizes through the template', async () => {
    vi.mocked(prisma.huddle.findUnique).mockResolvedValue({
      id: 'huddle-1',
      conversationId: 'conversation-1',
      startedById: 'user-1',
      livekitRoom: 'room-1',
      status: 'ACTIVE',
      startedAt: new Date('2026-06-15T12:00:00.000Z'),
      endedAt: null,
      meetingId: 'meeting-1',
      recordingEgressId: 'egress-1',
      conversation: {
        id: 'conversation-1',
        title: 'General',
        projectId: null,
        accountId: null,
        type: 'DIRECT',
        members: [{ userId: 'user-1' }],
        project: null,
      },
    })

    await endHuddle('huddle-1')

    expect(deleteRoom).toHaveBeenCalledWith('room-1')
    expect(stopEgress).not.toHaveBeenCalled()
  })

  it('never aborts the egress out-of-band when the LiveKit room is already gone', async () => {
    vi.mocked(deleteRoom).mockRejectedValueOnce(new Error('room not found'))
    vi.mocked(prisma.huddle.findUnique).mockResolvedValue({
      id: 'huddle-1',
      conversationId: 'conversation-1',
      startedById: 'user-1',
      livekitRoom: 'room-1',
      status: 'ACTIVE',
      startedAt: new Date('2026-06-15T12:00:00.000Z'),
      endedAt: null,
      meetingId: 'meeting-1',
      recordingEgressId: 'egress-1',
      conversation: {
        id: 'conversation-1',
        title: 'General',
        projectId: null,
        accountId: null,
        type: 'DIRECT',
        members: [{ userId: 'user-1' }],
        project: null,
      },
    })

    await endHuddle('huddle-1')

    expect(deleteRoom).toHaveBeenCalledWith('room-1')
    expect(stopEgress).not.toHaveBeenCalled()
  })

  it('ends a huddle whose open sessions are stale once LiveKit reports nobody in the room', async () => {
    vi.mocked(prisma.huddle.findUnique).mockResolvedValue({
      id: 'huddle-1',
      conversationId: 'conversation-1',
      startedById: 'user-1',
      livekitRoom: 'room-1',
      status: 'ACTIVE',
      startedAt: new Date('2026-06-15T12:00:00.000Z'),
      endedAt: null,
      meetingId: null,
      recordingEgressId: null,
      conversation: {
        id: 'conversation-1',
        title: 'General',
        projectId: null,
        accountId: null,
        type: 'DIRECT',
        members: [{ userId: 'user-1' }],
        project: null,
      },
    })
    mocks.txHuddleSessionCount.mockResolvedValue(1)
    vi.mocked(countStandardParticipants).mockResolvedValue(0)

    await endHuddle('huddle-1', { requireNoOpenSessions: true })

    expect(vi.mocked(countStandardParticipants)).toHaveBeenCalledWith('room-1')
    expect(mocks.txHuddleUpdateMany).toHaveBeenCalledWith({
      where: { id: 'huddle-1', status: { not: 'ENDED' } },
      data: { status: 'ENDED', endedAt: expect.any(Date) },
    })
    expect(mocks.txHuddleSessionUpdateMany).toHaveBeenCalledWith({
      where: { huddleId: 'huddle-1', leftAt: null },
      data: { leftAt: expect.any(Date) },
    })
  })

  it('keeps the huddle open while LiveKit still reports a real participant', async () => {
    vi.mocked(prisma.huddle.findUnique).mockResolvedValue({
      id: 'huddle-1',
      conversationId: 'conversation-1',
      startedById: 'user-1',
      livekitRoom: 'room-1',
      status: 'ACTIVE',
      startedAt: new Date('2026-06-15T12:00:00.000Z'),
      endedAt: null,
      meetingId: null,
      recordingEgressId: null,
      conversation: {
        id: 'conversation-1',
        title: 'General',
        projectId: null,
        accountId: null,
        type: 'DIRECT',
        members: [{ userId: 'user-1' }],
        project: null,
      },
    })
    mocks.txHuddleSessionCount.mockResolvedValue(1)
    vi.mocked(countStandardParticipants).mockResolvedValue(1)

    await endHuddle('huddle-1', { requireNoOpenSessions: true })

    expect(mocks.txHuddleUpdateMany).not.toHaveBeenCalled()
  })

  it('creates a missing huddle timeline card with ended metadata when a short huddle ends before side-effect repair', async () => {
    const startedAt = new Date('2026-06-15T12:00:00.000Z')
    vi.mocked(prisma.huddle.findUnique).mockResolvedValue({
      id: 'huddle-1',
      conversationId: 'conversation-1',
      startedById: 'user-1',
      livekitRoom: 'room-1',
      status: 'ACTIVE',
      startedAt,
      endedAt: null,
      meetingId: null,
      recordingEgressId: null,
      conversation: {
        id: 'conversation-1',
        title: 'General',
        projectId: 'project-1',
        accountId: 'account-1',
        type: 'PROJECT_CHAT',
        members: [{ userId: 'user-1' }, { userId: 'user-2' }],
        project: {
          members: [{ userId: 'user-1' }, { userId: 'user-2' }],
        },
      },
    })
    vi.mocked(prisma.huddleSession.findMany).mockResolvedValue([
      { userId: 'user-1' },
      { userId: 'user-2' },
    ])
    vi.mocked(prisma.user.findMany).mockResolvedValue([
      { id: 'user-1', firstName: 'Ada', lastName: 'Lovelace', avatarUrl: 'ada.png' },
      { id: 'user-2', firstName: 'Grace', lastName: 'Hopper', avatarUrl: null },
    ])
    vi.mocked(ensureHuddleStartedMessage).mockResolvedValue({
      created: true,
      message: { id: 'message-created' } as never,
    })

    await endHuddle('huddle-1')

    expect(ensureHuddleStartedMessage).toHaveBeenCalledWith({
      huddleId: 'huddle-1',
      conversationId: 'conversation-1',
      startedById: 'user-1',
      platform: 'INTERNAL',
      projectId: 'project-1',
      accountId: 'account-1',
      sentAt: startedAt,
      metadata: expect.objectContaining({
        endedAt: expect.any(String),
        startedAt: startedAt.toISOString(),
        durationSeconds: expect.any(Number),
        participantCount: 2,
        participants: [
          { id: 'user-1', name: 'Ada Lovelace', avatarUrl: 'ada.png' },
          { id: 'user-2', name: 'Grace Hopper', avatarUrl: null },
        ],
      }),
    })
    expect(markHuddleStartedMessageEnded).toHaveBeenCalledWith(
      'conversation-1',
      'huddle-1',
      expect.objectContaining({
        participantCount: 2,
        startedAt: startedAt.toISOString(),
      }),
    )
  })

  it('saves a scheduled meeting with the exact huddle timer interval when it ends', async () => {
    const startedAt = new Date('2026-06-15T12:00:00.000Z')
    const endedAt = new Date('2026-06-15T12:17:42.000Z')
    vi.useFakeTimers()
    vi.setSystemTime(endedAt)

    try {
      vi.mocked(prisma.huddle.findUnique).mockResolvedValue({
        id: 'huddle-1',
        conversationId: 'conversation-1',
        startedById: 'user-1',
        livekitRoom: 'room-1',
        status: 'ACTIVE',
        startedAt,
        endedAt: null,
        meetingId: 'meeting-1',
        recordingEgressId: null,
        conversation: {
          id: 'conversation-1',
          title: 'Daily Opening',
          projectId: null,
          accountId: null,
          deletedAt: null,
          type: 'CHANNEL',
          members: [{ userId: 'user-1' }],
          project: null,
        },
      } as never)

      await endHuddle('huddle-1')

      expect(mocks.txMeetingUpdateMany).toHaveBeenCalledWith({
        where: { id: 'meeting-1' },
        data: { actualEndTime: endedAt },
      })
      expect(mocks.txMeetingUpdateMany).toHaveBeenCalledWith({
        where: { id: 'meeting-1', scheduleId: { not: null } },
        data: { startTime: startedAt, endTime: endedAt },
      })
    } finally {
      vi.useRealTimers()
    }
  })
})
