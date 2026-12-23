import { beforeEach, describe, expect, it, vi } from 'vitest'

const prisma = vi.hoisted(() => ({
  conversation: { findUnique: vi.fn() },
  account: { findFirst: vi.fn() },
  project: { findFirst: vi.fn() },
  message: { count: vi.fn(), findMany: vi.fn() },
}))
const channelAccess = vi.hoisted(() => ({ canAccessChannelOrProjectChat: vi.fn() }))
const conversationAccess = vi.hoisted(() => ({ checkConversationAccess: vi.fn() }))
const presign = vi.hoisted(() => ({ presignAttachmentUrl: vi.fn() }))

vi.mock('../../../shared/lib/prisma', () => ({ prisma }))
vi.mock('../../../shared/access/channel-project-chat-access', () => channelAccess)
vi.mock('../../../shared/lib/conversation-access', () => conversationAccess)
vi.mock('../lib/attachment-presign', () => presign)
vi.mock('../mcp.audit', () => ({ writeAuditLog: vi.fn() }))

import { getMessagesTool } from './get-messages'

const conversationId = '00000000-0000-4000-8000-000000000041'
const parentId = '00000000-0000-4000-8000-000000000042'
const owner = { patId: 'p', userId: 'u1', role: 'OWNER', scopes: ['bd:read'] }

function reply() {
  return {
    id: 'msg-1',
    sentAt: new Date('2026-11-27T10:00:00.000Z'),
    content: 'on it',
    metadata: null,
    senderType: 'TEAM_MEMBER',
    senderId: 'u2',
    sender: { id: 'u2', firstName: 'Henry', lastName: 'Ali' },
    accountContact: null,
    accountContactId: null,
    externalSenderName: null,
    parentMessageId: parentId,
    threadReplyCount: 0,
    attachments: [],
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  prisma.conversation.findUnique.mockResolvedValue({
    id: conversationId,
    type: 'DIRECT',
    projectId: null,
    accountId: null,
  })
  conversationAccess.checkConversationAccess.mockResolvedValue({ ok: true })
  prisma.message.count.mockResolvedValue(1)
  prisma.message.findMany.mockResolvedValue([reply()])
})

describe('get_messages on DMs', () => {
  it('reads a DM the owner belongs to', async () => {
    const result = await getMessagesTool.run({ conversationId }, owner)

    expect(result.ok).toBe(true)
    expect(conversationAccess.checkConversationAccess).toHaveBeenCalledWith(
      'u1',
      'OWNER',
      conversationId,
      'read',
    )
  })

  it('hides a DM the owner is not in', async () => {
    conversationAccess.checkConversationAccess.mockResolvedValue({ ok: false, reason: 'forbidden' })

    const result = await getMessagesTool.run({ conversationId }, owner)

    expect(result).toMatchObject({ ok: false, error: { code: 'not_found' } })
    expect(prisma.message.findMany).not.toHaveBeenCalled()
  })

  it('hides DMs from a restricted owner connection', async () => {
    const result = await getMessagesTool.run(
      { conversationId },
      { ...owner, scopes: ['bd:read', 'bd:redact-finance'] },
    )

    expect(result).toMatchObject({ ok: false, error: { code: 'not_found' } })
    expect(conversationAccess.checkConversationAccess).not.toHaveBeenCalled()
  })

  it('filters to one thread', async () => {
    await getMessagesTool.run({ conversationId, threadParentId: parentId }, owner)

    expect(prisma.message.findMany.mock.calls[0][0].where).toMatchObject({
      parentMessageId: parentId,
    })
    expect(prisma.message.count.mock.calls[0][0].where).toMatchObject({ parentMessageId: parentId })
  })

  it('marks which messages the caller sent', async () => {
    prisma.message.findMany.mockResolvedValue([
      {
        ...reply(),
        id: 'msg-2',
        senderId: 'u1',
        sender: { id: 'u1', firstName: 'Sam', lastName: 'Brooks' },
      },
      reply(),
    ])

    const result = await getMessagesTool.run({ conversationId }, owner)

    expect(result).toMatchObject({
      ok: true,
      data: {
        items: [
          { id: 'msg-2', fromMe: true },
          { id: 'msg-1', fromMe: false },
        ],
      },
    })
  })

  it('returns thread fields', async () => {
    const result = await getMessagesTool.run({ conversationId }, owner)

    expect(result).toMatchObject({
      ok: true,
      data: { items: [{ parentMessageId: parentId, threadReplyCount: 0 }] },
    })
  })
})
