import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '../lib/prisma'
import { ringConversationMembers, ringUserIds } from './call-broadcast'
import { createRingingRecipients } from '../../modules/calls/calls.incoming.service'
import { sendToUser } from '../../modules/notifications/push-sender'

vi.mock('../lib/prisma', () => ({
  prisma: {
    projectMember: {
      findMany: vi.fn(),
    },
    conversationMember: {
      findMany: vi.fn(),
    },
    user: {
      findMany: vi.fn(),
    },
  },
}))

vi.mock('../../modules/calls/calls.incoming.service', () => ({
  createRingingRecipients: vi.fn(async (_huddleId: string, userIds: string[]) =>
    userIds.map((userId) => ({ userId, ringingReceipt: `receipt-for-${userId}` })),
  ),
  resolveHuddleConversationName: vi.fn(async () => 'Project Alpha'),
}))

vi.mock('../../modules/notifications/push-sender', () => ({
  sendToUser: vi.fn(async () => undefined),
}))

vi.mock('../lib/logger', () => ({
  logger: {
    warn: vi.fn(),
    error: vi.fn(),
  },
}))

describe('ringConversationMembers', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('rings only team users and excludes client portal users', async () => {
    vi.mocked(prisma.projectMember.findMany).mockResolvedValue([
      { userId: 'team-1' },
      { userId: 'client-1' },
    ])
    vi.mocked(prisma.user.findMany).mockResolvedValue([{ id: 'team-1' }])
    const emit = vi.fn()
    const io = { to: vi.fn(() => ({ emit })) }

    const targetCount = await ringConversationMembers(
      io as never,
      {
        id: 'conversation-1',
        type: 'PROJECT_CHAT',
        projectId: 'project-1',
        accountId: null,
        deletedAt: null,
      },
      { title: 'Project Alpha', projectName: 'Project Alpha' },
      {
        huddleId: 'huddle-1',
        conversationId: 'conversation-1',
        callKind: 'audio',
        projectId: 'project-1',
        startedBy: { id: 'starter-1', name: 'Ada', avatarUrl: null },
      },
      'starter-1',
    )

    expect(targetCount).toBe(1)
    expect(createRingingRecipients).toHaveBeenCalledWith('huddle-1', ['team-1'])
    expect(io.to).toHaveBeenCalledWith('user:team-1')
    expect(io.to).not.toHaveBeenCalledWith('user:client-1')
    expect(sendToUser).toHaveBeenCalledWith(
      'team-1',
      expect.objectContaining({
        type: 'CALL_INCOMING',
        huddleId: 'huddle-1',
      }),
    )
    expect(sendToUser).not.toHaveBeenCalledWith('client-1', expect.anything())
  })

  it('rings explicit user ids with the supplied incoming-call payload', async () => {
    const emit = vi.fn()
    const io = { to: vi.fn(() => ({ emit })) }

    const targetCount = await ringUserIds(io as never, ['user-1', 'user-2'], {
      huddleId: 'huddle-1',
      conversationId: 'conversation-1',
      callKind: 'audio',
      conversationName: 'Daily Opening',
      projectId: null,
      meetingId: 'meeting-1',
      startedBy: { id: 'owner-1', name: 'Olivia Owner', avatarUrl: null },
    })

    expect(targetCount).toBe(2)
    expect(createRingingRecipients).toHaveBeenCalledWith('huddle-1', ['user-1', 'user-2'])
    expect(io.to).toHaveBeenCalledWith('user:user-1')
    expect(io.to).toHaveBeenCalledWith('user:user-2')
    expect(emit).toHaveBeenCalledWith(
      'call:incoming',
      expect.objectContaining({
        huddleId: 'huddle-1',
        conversationName: 'Daily Opening',
        meetingId: 'meeting-1',
      }),
    )
    expect(sendToUser).toHaveBeenCalledWith(
      'user-1',
      expect.objectContaining({
        type: 'CALL_INCOMING',
        title: 'Daily Opening',
        body: 'Someone is waiting in the lobby. Join...',
        huddleId: 'huddle-1',
        meetingId: 'meeting-1',
      }),
    )
  })
})
