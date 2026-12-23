import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '../../shared/lib/prisma'
import { sendToUser } from './push-sender'
import { dispatch } from './notification-dispatcher'
import { processPendingNotificationPushes } from './notification-push-retry'

vi.mock('../../shared/lib/prisma', () => ({
  prisma: {
    notification: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    user: {
      findMany: vi.fn(),
    },
  },
}))

vi.mock('../../shared/lib/logger', () => ({
  logger: { warn: vi.fn(), error: vi.fn() },
}))

vi.mock('../presence/presence', () => ({
  getUserPresence: vi.fn(() => ({ web: false })),
}))

vi.mock('./push-sender', async () => {
  const actual = await vi.importActual<typeof import('./push-sender')>('./push-sender')
  return {
    ...actual,
    sendToUser: vi.fn(),
  }
})

const notificationMock = vi.mocked(prisma.notification)
const sendToUserMock = vi.mocked(sendToUser)

function payload() {
  return {
    title: 'Mention',
    body: 'hello',
    tag: 'mention:message-1',
    projectId: null,
    conversationId: 'conversation-1',
    conversationType: 'DIRECT' as const,
    messageId: 'message-1',
  }
}

describe('dispatch durable notification delivery state', () => {
  beforeEach(() => {
    notificationMock.findUnique.mockReset()
    notificationMock.findMany.mockReset()
    notificationMock.create.mockReset()
    notificationMock.update.mockReset()
    notificationMock.updateMany.mockReset()
    sendToUserMock.mockReset()
    sendToUserMock.mockResolvedValue({
      subscriptions: 1,
      attempted: 1,
      sent: 1,
      failed: 0,
      invalidated: 0,
    })
  })

  it('retries push for an existing deduped notification that was not marked sent', async () => {
    const socketEmit = vi.fn()
    const io = { to: vi.fn(() => ({ emit: socketEmit })) }
    notificationMock.findUnique.mockResolvedValue({
      id: 'notification-1',
      socketEmittedAt: new Date('2026-06-09T08:00:00.000Z'),
      pushSentAt: null,
    } as never)
    notificationMock.update.mockResolvedValue({} as never)
    notificationMock.updateMany.mockResolvedValue({ count: 1 } as never)

    await dispatch(io as never, {
      recipientIds: ['user-1'],
      type: 'MENTION',
      persist: true,
      dedup: { entityType: 'MESSAGE', entityId: 'message-1' },
      recipientRoles: new Map([['user-1', 'OWNER']]),
      payload: payload(),
    })

    expect(socketEmit).not.toHaveBeenCalled()
    expect(sendToUserMock).toHaveBeenCalledOnce()
    expect(notificationMock.update).toHaveBeenCalledWith({
      where: { id: 'notification-1' },
      data: expect.objectContaining({
        pushSentAt: expect.any(Date),
        pushDeliveryStartedAt: null,
        pushError: null,
      }),
    })
  })

  it('does not resend push for an existing deduped notification already marked sent', async () => {
    const io = { to: vi.fn(() => ({ emit: vi.fn() })) }
    notificationMock.findUnique.mockResolvedValue({
      id: 'notification-1',
      socketEmittedAt: new Date('2026-06-09T08:00:00.000Z'),
      pushSentAt: new Date('2026-06-09T08:00:01.000Z'),
    } as never)

    await dispatch(io as never, {
      recipientIds: ['user-1'],
      type: 'MENTION',
      persist: true,
      dedup: { entityType: 'MESSAGE', entityId: 'message-1' },
      recipientRoles: new Map([['user-1', 'OWNER']]),
      payload: payload(),
    })

    expect(sendToUserMock).not.toHaveBeenCalled()
  })

  it('marks a persisted notification terminal when the user has no push subscriptions', async () => {
    const io = { to: vi.fn(() => ({ emit: vi.fn() })) }
    notificationMock.findUnique.mockResolvedValue({
      id: 'notification-1',
      socketEmittedAt: new Date('2026-06-09T08:00:00.000Z'),
      pushSentAt: null,
    } as never)
    notificationMock.update.mockResolvedValue({} as never)
    notificationMock.updateMany.mockResolvedValue({ count: 1 } as never)
    sendToUserMock.mockResolvedValueOnce({
      subscriptions: 0,
      attempted: 0,
      sent: 0,
      failed: 0,
      invalidated: 0,
    })

    await dispatch(io as never, {
      recipientIds: ['user-1'],
      type: 'MENTION',
      persist: true,
      dedup: { entityType: 'MESSAGE', entityId: 'message-1' },
      recipientRoles: new Map([['user-1', 'OWNER']]),
      payload: payload(),
    })

    expect(notificationMock.update).toHaveBeenCalledWith({
      where: { id: 'notification-1' },
      data: {
        pushDeliveryStartedAt: null,
        pushSentAt: expect.any(Date),
        pushError: 'No push subscriptions',
      },
    })
  })

  it('keeps a persisted notification retryable when subscriptions exist but none accept delivery', async () => {
    const io = { to: vi.fn(() => ({ emit: vi.fn() })) }
    notificationMock.findUnique.mockResolvedValue({
      id: 'notification-1',
      socketEmittedAt: new Date('2026-06-09T08:00:00.000Z'),
      pushSentAt: null,
    } as never)
    notificationMock.update.mockResolvedValue({} as never)
    notificationMock.updateMany.mockResolvedValue({ count: 1 } as never)
    sendToUserMock.mockResolvedValueOnce({
      subscriptions: 2,
      attempted: 2,
      sent: 0,
      failed: 2,
      invalidated: 0,
    })

    await dispatch(io as never, {
      recipientIds: ['user-1'],
      type: 'MENTION',
      persist: true,
      dedup: { entityType: 'MESSAGE', entityId: 'message-1' },
      recipientRoles: new Map([['user-1', 'OWNER']]),
      payload: payload(),
    })

    expect(notificationMock.update).toHaveBeenCalledWith({
      where: { id: 'notification-1' },
      data: {
        pushDeliveryStartedAt: null,
        pushError: 'No push subscriptions accepted notification',
      },
    })
    expect(notificationMock.update).not.toHaveBeenCalledWith({
      where: { id: 'notification-1' },
      data: expect.objectContaining({ pushSentAt: expect.any(Date) }),
    })
  })

  it('retries stale persisted push notifications from the background worker', async () => {
    const now = new Date('2026-06-10T12:00:00.000Z')
    const io = { to: vi.fn(() => ({ emit: vi.fn() })) }
    notificationMock.findMany.mockResolvedValueOnce([
      {
        id: 'notification-1',
        userId: 'user-1',
        type: 'MENTION',
        title: 'You were mentioned',
        body: 'hello',
        entityType: 'MESSAGE',
        entityId: 'message-1',
        messageId: 'message-1',
        parentMessageId: null,
        conversationId: 'conversation-1',
        projectId: null,
        user: { role: 'OWNER' },
        conversation: { type: 'DIRECT', projectId: null },
      },
    ] as never)
    notificationMock.findMany.mockResolvedValueOnce([{ id: 'notification-1' }] as never)
    notificationMock.update.mockResolvedValue({} as never)
    notificationMock.updateMany.mockResolvedValueOnce({ count: 1 } as never)
    sendToUserMock.mockResolvedValueOnce({
      subscriptions: 1,
      attempted: 1,
      sent: 1,
      failed: 0,
      invalidated: 0,
    })

    const result = await processPendingNotificationPushes(io as never, { limit: 10, now })

    expect(result).toEqual({
      selected: 1,
      claimed: 1,
      sent: 1,
      failed: 0,
      noTargets: 0,
    })
    expect(sendToUserMock).toHaveBeenCalledWith(
      'user-1',
      expect.objectContaining({
        type: 'MENTION',
        title: 'You were mentioned',
        body: 'hello',
        tag: 'mention:message-1',
        conversationId: 'conversation-1',
        messageId: 'message-1',
      }),
      { web: true },
    )
    expect(notificationMock.update).toHaveBeenCalledWith({
      where: { id: 'notification-1' },
      data: {
        pushSentAt: expect.any(Date),
        pushDeliveryStartedAt: null,
        pushError: null,
      },
    })
  })
})
