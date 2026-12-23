import { beforeEach, describe, expect, it, vi } from 'vitest'

const prismaMock = vi.hoisted(() => ({
  notification: {
    count: vi.fn(),
    findMany: vi.fn(),
  },
}))

vi.mock('../../shared/lib/prisma', () => ({ prisma: prismaMock }))
vi.mock('../../shared/lib/avatar', () => ({
  signAllAvatars: <T>(value: T) => Promise.resolve(value),
}))

import { decodeNotificationCursor, encodeNotificationCursor } from './notification-cursor'
import { listNotifications } from './notifications.service'

function notification(
  id: string,
  isRead: boolean,
  createdAt = new Date('2026-08-19T10:00:00.000Z'),
) {
  return {
    id,
    userId: 'user-1',
    type: 'TASK_ASSIGNED',
    title: 'Task assigned',
    body: 'Review the task',
    isRead,
    entityType: null,
    entityId: null,
    messageId: null,
    parentMessageId: null,
    conversationId: null,
    projectId: null,
    socketEmittedAt: null,
    pushDeliveryStartedAt: null,
    pushLastAttemptAt: null,
    pushSentAt: null,
    pushAttemptCount: 0,
    pushError: null,
    createdAt,
    message: null,
    conversation: null,
  }
}

describe('listNotifications', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    prismaMock.notification.count.mockResolvedValue(0)
    prismaMock.notification.findMany.mockResolvedValue([])
  })

  it('returns the first 20 unread rows with a cursor and total unread count', async () => {
    const rows = Array.from({ length: 21 }, (_, index) =>
      notification(
        `notification-${String(index + 1).padStart(2, '0')}`,
        false,
        new Date(Date.UTC(2026, 7, 19, 12, 0, -index)),
      ),
    )
    prismaMock.notification.findMany.mockResolvedValue(rows)
    prismaMock.notification.count.mockResolvedValue(37)

    const result = await listNotifications(
      'user-1',
      { section: 'unread', limit: 20 },
      new Date('2026-08-19T12:00:00.000Z'),
    )

    expect(prismaMock.notification.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'user-1', isRead: false, type: { not: 'MESSAGE' } },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 21,
      }),
    )
    expect(prismaMock.notification.count).toHaveBeenCalledWith({
      where: { userId: 'user-1', isRead: false, type: { not: 'MESSAGE' } },
    })
    expect(result.data.map((row: { id: string }) => row.id)).toEqual(
      rows.slice(0, 20).map((row) => row.id),
    )
    expect(result.unreadCount).toBe(37)
    expect(decodeNotificationCursor(result.nextCursor!)).toEqual({
      createdAt: rows[19].createdAt,
      id: rows[19].id,
    })
  })

  it('limits earlier rows to the 30-day retention window', async () => {
    prismaMock.notification.findMany.mockResolvedValue([
      notification('recent-read', true, new Date('2026-08-18T12:00:00.000Z')),
    ])

    const result = await listNotifications(
      'user-1',
      { section: 'earlier', limit: 20 },
      new Date('2026-08-19T12:00:00.000Z'),
    )

    expect(prismaMock.notification.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          userId: 'user-1',
          isRead: true,
          type: { not: 'MESSAGE' },
          createdAt: { gte: new Date('2026-07-20T12:00:00.000Z') },
        },
        take: 21,
      }),
    )
    expect(result.nextCursor).toBeNull()
  })

  it('continues after a stable timestamp and id boundary', async () => {
    const boundary = {
      createdAt: new Date('2026-08-19T10:00:00.000Z'),
      id: 'notification-20',
    }

    await listNotifications('user-1', {
      section: 'unread',
      limit: 20,
      cursor: encodeNotificationCursor(boundary),
    })

    expect(prismaMock.notification.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          userId: 'user-1',
          isRead: false,
          type: { not: 'MESSAGE' },
          OR: [
            { createdAt: { lt: boundary.createdAt } },
            { createdAt: boundary.createdAt, id: { lt: boundary.id } },
          ],
        },
      }),
    )
  })

  it('filters rows by type without narrowing the total unread count', async () => {
    prismaMock.notification.count.mockResolvedValue(8)

    const result = await listNotifications('user-1', {
      section: 'unread',
      type: 'MENTION',
      limit: 20,
    })

    expect(prismaMock.notification.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'user-1', isRead: false, type: 'MENTION' },
      }),
    )
    expect(prismaMock.notification.count).toHaveBeenCalledWith({
      where: { userId: 'user-1', isRead: false, type: { not: 'MESSAGE' } },
    })
    expect(result.unreadCount).toBe(8)
  })
})
