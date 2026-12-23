import { beforeEach, describe, expect, it, vi } from 'vitest'
import webpush from 'web-push'
import { prisma } from '../../shared/lib/prisma'
import { sendToUser } from './push-sender'
import type { PushPayload } from './push-types'

vi.hoisted(() => {
  process.env.VAPID_PUBLIC_KEY = 'public'
  process.env.VAPID_PRIVATE_KEY = 'private'
  process.env.VAPID_SUBJECT = 'mailto:test@example.com'
})

vi.mock('../../shared/lib/prisma', () => ({
  prisma: { pushSubscription: { findMany: vi.fn(), delete: vi.fn(), update: vi.fn() } },
}))

vi.mock('../../shared/lib/logger', () => ({ logger: { warn: vi.fn() } }))

vi.mock('web-push', () => ({ default: { setVapidDetails: vi.fn(), sendNotification: vi.fn() } }))

const subscriptions = vi.mocked(prisma.pushSubscription)

const payload: PushPayload = {
  type: 'MENTION',
  title: 'Mention',
  body: 'hello',
  tag: 'mention:message-1',
  projectId: null,
}

const subscription = (id: string) => ({ id, endpoint: id, p256dh: 'key', auth: 'auth' })

describe('sendToUser web push', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    subscriptions.findMany.mockResolvedValue([subscription('a'), subscription('b')] as never)
    subscriptions.delete.mockResolvedValue({} as never)
    subscriptions.update.mockResolvedValue({} as never)
  })

  it('sends to live subscriptions and removes gone ones', async () => {
    vi.mocked(webpush.sendNotification)
      .mockResolvedValueOnce({} as never)
      .mockRejectedValueOnce({ statusCode: 410 })

    await expect(sendToUser('user-1', payload)).resolves.toEqual({
      subscriptions: 2,
      attempted: 2,
      sent: 1,
      failed: 0,
      invalidated: 1,
    })
    expect(subscriptions.delete).toHaveBeenCalledWith({ where: { id: 'b' } })
  })

  it('sends nothing when web delivery is off', async () => {
    await expect(sendToUser('user-1', payload, { web: false })).resolves.toMatchObject({
      subscriptions: 0,
    })
    expect(webpush.sendNotification).not.toHaveBeenCalled()
  })
})
