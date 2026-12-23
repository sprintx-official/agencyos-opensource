import { beforeEach, describe, expect, it, vi } from 'vitest'
import { applyDefaultMocks } from './calls.service.test-support'
import { prisma } from '../../shared/lib/prisma'
import { dispatch } from '../notifications/notification-dispatcher'
import { getConversationTeamMemberIds } from '../../shared/socket/conversation-broadcast'
import { endHuddle } from './calls.service'

describe('calls service lifecycle reliability - endHuddle missed-call notices', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    applyDefaultMocks()
  })

  it('sends missed-huddle notifications only to eligible direct-conversation team members', async () => {
    vi.mocked(getConversationTeamMemberIds).mockResolvedValue(['host-1', 'team-2'])
    vi.mocked(prisma.huddle.findUnique).mockResolvedValue({
      id: 'huddle-1',
      conversationId: 'conversation-1',
      startedById: 'host-1',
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
        deletedAt: null,
        type: 'DIRECT',
        members: [{ userId: 'host-1' }, { userId: 'team-2' }, { userId: 'client-1' }],
        project: null,
      },
      startedBy: { firstName: 'Ada', lastName: 'Lovelace' },
    })
    vi.mocked(prisma.huddleSession.findMany).mockResolvedValue([{ userId: 'host-1' }])
    vi.mocked(prisma.user.findMany).mockResolvedValue([
      { id: 'host-1', firstName: 'Ada', lastName: 'Lovelace', avatarUrl: null },
    ])

    await endHuddle('huddle-1')

    expect(getConversationTeamMemberIds).toHaveBeenCalledWith({
      id: 'conversation-1',
      type: 'DIRECT',
      projectId: null,
      accountId: null,
      deletedAt: null,
    })
    expect(dispatch).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        recipientIds: ['team-2'],
        payload: expect.objectContaining({ tag: 'missed-huddle:huddle-1' }),
      }),
    )
  })

  it('skips the missed-huddle reminder for rung recipients but keeps it for never-rung members', async () => {
    vi.mocked(getConversationTeamMemberIds).mockResolvedValue(['host-1', 'rung-2', 'team-3'])
    vi.mocked(prisma.huddleRecipient.findMany).mockResolvedValue([{ userId: 'rung-2' }] as never)
    vi.mocked(prisma.huddle.findUnique).mockResolvedValue({
      id: 'huddle-1',
      conversationId: 'conversation-1',
      startedById: 'host-1',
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
        deletedAt: null,
        type: 'DIRECT',
        members: [{ userId: 'host-1' }],
        project: null,
      },
      startedBy: { firstName: 'Ada', lastName: 'Lovelace' },
    })
    vi.mocked(prisma.huddleSession.findMany).mockResolvedValue([{ userId: 'host-1' }])
    vi.mocked(prisma.user.findMany).mockResolvedValue([
      { id: 'host-1', firstName: 'Ada', lastName: 'Lovelace', avatarUrl: null },
    ])

    await endHuddle('huddle-1')

    expect(dispatch).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        type: 'MEETING_REMINDER',
        recipientIds: ['team-3'],
      }),
    )
  })

  it('does not send missed-huddle notifications for passive project-chat huddles', async () => {
    vi.mocked(getConversationTeamMemberIds).mockResolvedValue(['host-1', 'team-2'])
    vi.mocked(prisma.huddle.findUnique).mockResolvedValue({
      id: 'huddle-1',
      conversationId: 'conversation-1',
      startedById: 'host-1',
      livekitRoom: 'room-1',
      status: 'ACTIVE',
      startedAt: new Date('2026-06-15T12:00:00.000Z'),
      endedAt: null,
      meetingId: null,
      recordingEgressId: null,
      conversation: {
        id: 'conversation-1',
        title: 'Project Alpha',
        projectId: 'project-1',
        accountId: 'account-1',
        deletedAt: null,
        type: 'PROJECT_CHAT',
        members: [{ userId: 'host-1' }, { userId: 'team-2' }],
        project: {
          members: [{ userId: 'host-1' }, { userId: 'team-2' }],
        },
      },
    })
    vi.mocked(prisma.huddleSession.findMany).mockResolvedValue([{ userId: 'host-1' }])
    vi.mocked(prisma.user.findMany).mockResolvedValue([
      { id: 'host-1', firstName: 'Ada', lastName: 'Lovelace', avatarUrl: null },
    ])

    await endHuddle('huddle-1')

    expect(getConversationTeamMemberIds).not.toHaveBeenCalled()
    expect(dispatch).not.toHaveBeenCalled()
  })
})
