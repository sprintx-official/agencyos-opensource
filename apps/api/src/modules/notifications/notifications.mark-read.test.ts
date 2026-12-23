import { beforeEach, describe, expect, it, vi } from 'vitest'

const prismaMock = vi.hoisted(() => ({
  $transaction: vi.fn(async (ops: unknown[]) => ops),
  conversationRead: { upsert: vi.fn(() => 'upsert'), updateMany: vi.fn(() => 'advance') },
  notification: { updateMany: vi.fn(() => 'notifications') },
  message: { findFirst: vi.fn() },
  conversationMember: { findUnique: vi.fn() },
  conversation: { findUnique: vi.fn() },
}))

vi.mock('../../shared/lib/prisma', () => ({ prisma: prismaMock }))
vi.mock('../../shared/lib/conversation-access', () => ({
  checkConversationAccess: vi.fn(async () => ({ ok: true })),
}))
vi.mock('../../shared/lib/avatar', () => ({ signAllAvatars: vi.fn(async (v: unknown) => v) }))

import { markConversationRead } from './notifications.service'

const key = { userId_conversationId: { userId: 'u1', conversationId: 'c1' } }
const notificationsThrough = (seq: bigint) => ({
  where: {
    userId: 'u1',
    conversationId: 'c1',
    isRead: false,
    OR: [{ messageId: null }, { message: { serverSeq: { lte: seq } } }],
  },
  data: { isRead: true },
})

describe('markConversationRead', () => {
  beforeEach(() => vi.resetAllMocks())

  it('without throughSeq it marks the whole chat read as today', async () => {
    await markConversationRead('u1', 'OWNER', 'c1')
    expect(prismaMock.conversationRead.upsert).toHaveBeenCalledWith({
      where: key,
      create: { userId: 'u1', conversationId: 'c1', lastReadAt: expect.any(Date) },
      update: { lastReadAt: expect.any(Date) },
    })
    expect(prismaMock.message.findFirst).not.toHaveBeenCalled()
  })

  it('with throughSeq it reads through that message and never moves backwards', async () => {
    const at = new Date('2026-11-29T09:30:00.000Z')
    prismaMock.message.findFirst.mockResolvedValue({ createdAt: at })
    await markConversationRead('u1', 'OWNER', 'c1', 41)
    expect(prismaMock.message.findFirst).toHaveBeenCalledWith({
      where: { conversationId: 'c1', serverSeq: { lte: 41n } },
      orderBy: { serverSeq: 'desc' },
      select: { createdAt: true },
    })
    expect(prismaMock.conversationRead.upsert).toHaveBeenCalledWith({
      where: key,
      create: { userId: 'u1', conversationId: 'c1', lastReadAt: at },
      update: {},
    })
    expect(prismaMock.conversationRead.updateMany).toHaveBeenCalledWith({
      where: { userId: 'u1', conversationId: 'c1', lastReadAt: { lt: at } },
      data: { lastReadAt: at },
    })
    expect(prismaMock.notification.updateMany).toHaveBeenCalledWith(notificationsThrough(41n))
    expect(prismaMock.$transaction).toHaveBeenCalledWith(['upsert', 'advance', 'notifications'])
  })

  it('a throughSeq below every message leaves the read cursor alone', async () => {
    prismaMock.message.findFirst.mockResolvedValue(null)
    await markConversationRead('u1', 'OWNER', 'c1', 2)
    expect(prismaMock.conversationRead.upsert).not.toHaveBeenCalled()
    expect(prismaMock.notification.updateMany).toHaveBeenCalledWith(notificationsThrough(2n))
    expect(prismaMock.$transaction).toHaveBeenCalledWith(['notifications'])
  })

  it('a first read through an old message never starts before the user joined', async () => {
    const at = new Date('2026-11-29T09:30:00.000Z')
    const joined = new Date('2026-11-29T11:00:00.000Z')
    prismaMock.message.findFirst.mockResolvedValue({ createdAt: at })
    prismaMock.conversationMember.findUnique.mockResolvedValue({ addedAt: joined })
    prismaMock.conversation.findUnique.mockResolvedValue({
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
    })
    await markConversationRead('u1', 'OWNER', 'c1', 41)
    expect(prismaMock.conversationMember.findUnique).toHaveBeenCalledWith({
      where: { conversationId_userId: { conversationId: 'c1', userId: 'u1' } },
      select: { addedAt: true },
    })
    expect(prismaMock.conversationRead.upsert).toHaveBeenCalledWith({
      where: key,
      create: { userId: 'u1', conversationId: 'c1', lastReadAt: joined },
      update: {},
    })
  })

  it('a first read with no membership row never starts before the chat was created', async () => {
    const at = new Date('2026-11-29T09:30:00.000Z')
    const created = new Date('2026-11-29T10:00:00.000Z')
    prismaMock.message.findFirst.mockResolvedValue({ createdAt: at })
    prismaMock.conversationMember.findUnique.mockResolvedValue(null)
    prismaMock.conversation.findUnique.mockResolvedValue({ createdAt: created })
    await markConversationRead('u1', 'OWNER', 'c1', 41)
    expect(prismaMock.conversationRead.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: { userId: 'u1', conversationId: 'c1', lastReadAt: created },
      }),
    )
  })
})
