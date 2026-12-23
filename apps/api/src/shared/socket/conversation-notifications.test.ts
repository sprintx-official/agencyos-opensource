import { beforeEach, describe, expect, it, vi } from 'vitest'

const prismaMock = vi.hoisted(() => ({
  message: { findMany: vi.fn() },
  conversation: { findUnique: vi.fn() },
  conversationMember: { findMany: vi.fn(), findUnique: vi.fn() },
  project: { findUnique: vi.fn() },
  projectMember: { findMany: vi.fn() },
  user: { findMany: vi.fn(), findUnique: vi.fn() },
  notification: {
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
  },
}))

const projectAccessMock = vi.hoisted(() => ({ checkProjectAccess: vi.fn() }))

vi.mock('../lib/prisma', () => ({ prisma: prismaMock }))
vi.mock('../access/project-access', () => projectAccessMock)
vi.mock('../../modules/presence/presence', () => ({
  getUserPresence: () => ({ web: true, mobile: false }),
}))
vi.mock('../../modules/notifications/push-sender', () => ({
  sendToUser: vi.fn(),
  persistExpoPushReceipts: vi.fn(),
}))

import { dispatchForMessage, dispatchForThreadReply } from './conversation-notifications'

describe('dispatchForThreadReply', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    prismaMock.message.findMany.mockResolvedValue([{ senderId: 'owner-1' }])
    prismaMock.user.findMany.mockResolvedValue([{ id: 'owner-1', role: 'OWNER' }])
    prismaMock.conversation.findUnique.mockResolvedValue({
      id: 'conversation-1',
      type: 'PROJECT_CHAT',
      projectId: 'project-1',
      accountId: 'account-1',
      deletedAt: null,
    })
    prismaMock.notification.create.mockResolvedValue({
      id: 'notification-1',
      socketEmittedAt: null,
      pushSentAt: null,
    })
    prismaMock.notification.update.mockResolvedValue({})
    prismaMock.notification.updateMany.mockResolvedValue({ count: 0 })
    projectAccessMock.checkProjectAccess.mockImplementation(
      async (_userId: string, role: string) => role === 'OWNER',
    )
  })

  it('notifies an accessible thread participant missing from the shared project-member roles', async () => {
    const emit = vi.fn()
    const io = { to: vi.fn(() => ({ emit })) }

    await dispatchForThreadReply({
      io: io as never,
      conversation: {
        id: 'conversation-1',
        type: 'PROJECT_CHAT',
        projectId: 'project-1',
        accountId: 'account-1',
        deletedAt: null,
      },
      parentMessageId: 'parent-1',
      message: {
        id: 'reply-1',
        conversationId: 'conversation-1',
        parentMessageId: 'parent-1',
        projectId: 'project-1',
      },
      senderId: 'builder-1',
      content: 'Thread reply',
      recipientRoles: new Map([['builder-2', 'BUILDER']]),
    })

    expect(io.to).toHaveBeenCalledWith('user:owner-1')
    expect(emit).toHaveBeenCalledWith(
      'notification:new',
      expect.objectContaining({
        type: 'THREAD_REPLY',
        conversationId: 'conversation-1',
        messageId: 'reply-1',
        parentMessageId: 'parent-1',
      }),
    )
  })
})

describe('dispatchForMessage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    prismaMock.projectMember.findMany.mockResolvedValue([{ userId: 'builder-2' }])
    prismaMock.project.findUnique.mockResolvedValue({ name: 'testing' })
    prismaMock.user.findUnique.mockResolvedValue({ firstName: 'Sam', lastName: 'Kerr' })
    prismaMock.notification.create.mockResolvedValue({
      id: 'notification-1',
      socketEmittedAt: null,
      pushSentAt: null,
    })
    prismaMock.notification.update.mockResolvedValue({})
    prismaMock.notification.updateMany.mockResolvedValue({ count: 0 })
  })

  it('identifies the sender in a project-chat notification title', async () => {
    const emit = vi.fn()
    const io = { to: vi.fn(() => ({ emit })) }

    await dispatchForMessage({
      io: io as never,
      conversation: {
        id: 'conversation-1',
        type: 'PROJECT_CHAT',
        projectId: 'project-1',
        accountId: 'account-1',
        deletedAt: null,
      },
      message: {
        id: 'message-1',
        conversationId: 'conversation-1',
        parentMessageId: null,
        projectId: 'project-1',
      },
      mentionsNorm: { userIds: [], everyone: false, here: false },
      senderId: 'builder-1',
      content: 'hi sam',
      recipientRoles: new Map([['builder-2', 'BUILDER']]),
    })

    expect(emit).toHaveBeenCalledWith(
      'notification:new',
      expect.objectContaining({ type: 'MESSAGE', title: 'Sam Kerr in testing', body: 'hi sam' }),
    )
  })

  it('deduplicates direct-message notifications by message ID', async () => {
    prismaMock.conversationMember.findMany.mockResolvedValue([{ userId: 'builder-2' }])
    const io = { to: vi.fn(() => ({ emit: vi.fn() })) }

    await dispatchForMessage({
      io: io as never,
      conversation: {
        id: 'conversation-1',
        type: 'DIRECT',
        projectId: null,
        accountId: 'account-1',
        deletedAt: null,
      },
      message: {
        id: 'message-1',
        conversationId: 'conversation-1',
        parentMessageId: null,
        projectId: null,
      },
      mentionsNorm: { userIds: [], everyone: false, here: false },
      senderId: 'builder-1',
      content: 'hi sam',
      recipientRoles: new Map([['builder-2', 'BUILDER']]),
    })

    expect(prismaMock.notification.findUnique).toHaveBeenCalledWith({
      where: {
        userId_type_entityType_entityId: {
          userId: 'builder-2',
          type: 'MESSAGE',
          entityType: 'MESSAGE',
          entityId: 'message-1',
        },
      },
      select: { id: true, socketEmittedAt: true, pushSentAt: true },
    })
  })
})
