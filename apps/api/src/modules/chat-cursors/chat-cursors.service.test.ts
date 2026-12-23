import { beforeEach, describe, expect, it, vi } from 'vitest'

const tx = vi.hoisted(() => ({
  conversation: { findUnique: vi.fn() },
  conversationRead: { upsert: vi.fn(), update: vi.fn() },
  notification: { updateMany: vi.fn() },
  $queryRaw: vi.fn(),
}))
vi.mock('../../shared/lib/prisma', () => ({
  prisma: { $transaction: (fn: (t: typeof tx) => unknown) => fn(tx) },
}))

import { advanceCursor } from './chat-cursors.service'

beforeEach(() => {
  vi.clearAllMocks()
  tx.conversation.findUnique.mockResolvedValue({ msgSeq: 10n })
  tx.conversationRead.upsert.mockResolvedValue({})
  tx.$queryRaw.mockResolvedValue([{ lastDeliveredSeq: 2n, lastReadSeq: 1n }])
})

describe('advanceCursor', () => {
  it('writes the merged cursor and marks notifications read when read moves', async () => {
    const out = await advanceCursor({ userId: 'u', conversationId: 'c', readSeq: 7 })
    expect(out).toEqual({ userId: 'u', deliveredSeq: 7, readSeq: 7 })
    expect(tx.conversationRead.update.mock.calls[0][0].data).toMatchObject({
      lastDeliveredSeq: 7n,
      lastReadSeq: 7n,
    })
    expect(tx.notification.updateMany).toHaveBeenCalled()
  })

  it('does not touch notifications for delivered-only moves', async () => {
    await advanceCursor({ userId: 'u', conversationId: 'c', deliveredSeq: 5 })
    expect(tx.notification.updateMany).not.toHaveBeenCalled()
  })

  it('returns null when nothing moved', async () => {
    tx.$queryRaw.mockResolvedValue([{ lastDeliveredSeq: 9n, lastReadSeq: 9n }])
    expect(await advanceCursor({ userId: 'u', conversationId: 'c', readSeq: 3 })).toBeNull()
    expect(tx.conversationRead.update).not.toHaveBeenCalled()
  })
})
