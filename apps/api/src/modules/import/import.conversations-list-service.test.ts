import { describe, expect, it, vi } from 'vitest'

const prismaMock = vi.hoisted(() => ({
  user: { findUnique: vi.fn() },
  conversation: { findMany: vi.fn(), count: vi.fn() },
  userPinnedConversation: { findMany: vi.fn() },
  conversationRead: { findMany: vi.fn() },
  conversationMember: { findMany: vi.fn() },
  message: { groupBy: vi.fn() },
  projectMember: { findMany: vi.fn() },
}))

vi.mock('../../shared/lib/prisma', () => ({ prisma: prismaMock }))
vi.mock('../../shared/lib/avatar', () => ({ signAllAvatars: vi.fn(async (v: unknown) => v) }))

import {
  computeUnreadTotal,
  conversationListTitle,
  listConversations,
  toLastMessage,
} from './import.conversations-list-service'

describe('computeUnreadTotal', () => {
  it('sums unread across accessible team conversations', async () => {
    const createdAt = new Date('2026-01-01')
    prismaMock.user.findUnique.mockResolvedValue({ role: 'OWNER' })
    prismaMock.conversation.findMany.mockResolvedValue([
      { id: 'c1', createdAt },
      { id: 'c2', createdAt },
    ])
    prismaMock.conversationRead.findMany.mockResolvedValue([])
    prismaMock.conversationMember.findMany.mockResolvedValue([])
    prismaMock.message.groupBy.mockResolvedValue([
      { conversationId: 'c1', _count: { _all: 3 } },
      { conversationId: 'c2', _count: { _all: 2 } },
    ])
    await expect(computeUnreadTotal('u1')).resolves.toBe(5)
  })
})

describe('conversationListTitle', () => {
  it('uses the active meeting schedule title for schedule-backed channels', () => {
    expect(
      conversationListTitle({
        type: 'CHANNEL',
        title: 'daily meeting',
        meetingSchedules: [{ title: 'daily meeting Rename again' }],
      }),
    ).toBe('daily meeting Rename again')
  })

  it('keeps the conversation title for regular channels', () => {
    expect(
      conversationListTitle({
        type: 'CHANNEL',
        title: 'chat-channel',
        meetingSchedules: [],
      }),
    ).toBe('chat-channel')
  })
})

describe('toLastMessage', () => {
  it('keeps the old keys, adds messageType and attachmentCount, and drops _count', () => {
    const sentAt = new Date('2026-01-01')
    const out = toLastMessage({
      id: 'm1',
      content: '',
      sentAt,
      senderType: 'USER',
      externalSenderName: null,
      messageType: 'FILE',
      _count: { attachments: 2 },
    })
    expect(out).toEqual({
      id: 'm1',
      content: '',
      sentAt,
      senderType: 'USER',
      externalSenderName: null,
      messageType: 'FILE',
      attachmentCount: 2,
      attachmentMimeType: null,
    })
    expect(out).not.toHaveProperty('_count')
  })

  it('exposes the first attachment mime type and drops the attachments relation', () => {
    const out = toLastMessage({
      id: 'm2',
      content: '',
      sentAt: new Date('2026-01-02'),
      senderType: 'USER',
      externalSenderName: null,
      messageType: 'FILE',
      attachments: [{ mimeType: 'audio/webm' }],
      _count: { attachments: 1 },
    })
    expect(out).toEqual(
      expect.objectContaining({ attachmentCount: 1, attachmentMimeType: 'audio/webm' }),
    )
    expect(out).not.toHaveProperty('attachments')
  })

  it('is null when there are no messages', () => {
    expect(toLastMessage(undefined)).toBeNull()
  })
})

describe('listConversations sync fields', () => {
  it('list rows carry numeric sync fields and never the raw bigint msgSeq', async () => {
    prismaMock.userPinnedConversation.findMany.mockResolvedValue([])
    prismaMock.conversation.findMany.mockResolvedValue([
      {
        id: 'c1',
        type: 'DIRECT',
        title: null,
        projectId: null,
        msgSeq: 9n,
        createdAt: new Date('2026-01-01'),
        messages: [],
        _count: { messages: 0 },
        meetingSchedules: [],
        members: [
          { userId: 'u1', user: { id: 'u1', firstName: 'A', lastName: 'B', avatarUrl: null } },
        ],
      },
    ])
    prismaMock.conversation.count.mockResolvedValue(1)
    prismaMock.conversationRead.findMany.mockResolvedValue([
      { conversationId: 'c1', lastReadAt: new Date('2026-01-02'), lastReadSeq: 5n },
    ])
    prismaMock.conversationMember.findMany.mockResolvedValue([])
    prismaMock.message.groupBy.mockResolvedValue([])
    const { data } = await listConversations({
      role: 'OWNER',
      userId: 'u1',
      page: 1,
      limit: 100,
      scope: 'internal',
    })
    expect(data[0]).toMatchObject({ id: 'c1', headSeq: 9, lastReadSeq: 5, isMember: true })
    expect(data[0]).not.toHaveProperty('msgSeq')
    expect(() => JSON.stringify(data)).not.toThrow()
  })
})

describe('listConversations', () => {
  it('orders pages by updatedAt then id so tied rows keep their page', async () => {
    prismaMock.userPinnedConversation.findMany.mockResolvedValue([])
    prismaMock.conversation.findMany.mockResolvedValue([])
    prismaMock.conversation.count.mockResolvedValue(0)
    prismaMock.conversationRead.findMany.mockResolvedValue([])
    prismaMock.conversationMember.findMany.mockResolvedValue([])
    await listConversations({ role: 'OWNER', userId: 'u1', page: 2, limit: 100, scope: 'internal' })
    expect(prismaMock.conversation.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
        skip: 100,
        take: 100,
      }),
    )
  })
})
