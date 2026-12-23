import { beforeEach, describe, expect, it, vi } from 'vitest'

const prisma = vi.hoisted(() => ({
  conversation: { findUnique: vi.fn() },
  account: { findFirst: vi.fn() },
  project: { findFirst: vi.fn() },
  message: { count: vi.fn(), findMany: vi.fn() },
}))
const access = vi.hoisted(() => ({ canAccessChannelOrProjectChat: vi.fn() }))
const presign = vi.hoisted(() => ({ presignAttachmentUrl: vi.fn() }))

vi.mock('../../../shared/lib/prisma', () => ({ prisma }))
vi.mock('../../../shared/access/channel-project-chat-access', () => access)
vi.mock('../lib/attachment-presign', () => presign)
vi.mock('../mcp.audit', () => ({ writeAuditLog: vi.fn() }))

import { getMessagesTool } from './get-messages'

const conversationId = '00000000-0000-4000-8000-000000000031'
const accountId = '00000000-0000-4000-8000-000000000032'
const projectId = '00000000-0000-4000-8000-000000000033'

function ctx(role: string) {
  return { patId: 'pat-1', userId: 'user-1', role, scopes: ['bd:read'] }
}

function conversation(type: string) {
  return {
    id: conversationId,
    type,
    projectId: type === 'PROJECT_CHAT' ? projectId : null,
    accountId,
  }
}

function messageWithAttachment() {
  return {
    id: 'msg-1',
    sentAt: new Date('2026-11-24T10:00:00.000Z'),
    content: 'See the attached file',
    metadata: null,
    senderType: 'TEAM_MEMBER',
    senderId: 'user-2',
    sender: { id: 'user-2', firstName: 'Ayesha', lastName: 'Kerr' },
    accountContact: null,
    accountContactId: null,
    externalSenderName: null,
    attachments: [
      {
        id: 'att-1',
        fileName: 'invoice.pdf',
        fileType: 'DOCUMENT',
        fileSize: 1200,
        storageKey: 'files/invoice.pdf',
        mimeType: 'application/pdf',
      },
    ],
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  prisma.message.count.mockResolvedValue(0)
  prisma.message.findMany.mockResolvedValue([])
  presign.presignAttachmentUrl.mockResolvedValue('https://signed.example/invoice.pdf')
})

describe.each(['BUILDER', 'TEAM_LEAD'])('get_messages %s rules', (role) => {
  it('assigned to the account still cannot read its IMPORTED chat', async () => {
    prisma.conversation.findUnique.mockResolvedValue(conversation('IMPORTED'))
    prisma.account.findFirst.mockResolvedValue({ id: accountId })
    const result = await getMessagesTool.run({ conversationId }, ctx(role))
    expect(result).toEqual(expect.objectContaining({ ok: false }))
    expect((result as { error: { code: string } }).error.code).toBe('not_found')
    expect(prisma.account.findFirst).not.toHaveBeenCalled()
    expect(prisma.message.findMany).not.toHaveBeenCalled()
  })

  it('cannot read a CHANNEL even as a member', async () => {
    prisma.conversation.findUnique.mockResolvedValue(conversation('CHANNEL'))
    access.canAccessChannelOrProjectChat.mockResolvedValue(true)
    const result = await getMessagesTool.run({ conversationId }, ctx(role))
    expect((result as { error: { code: string } }).error.code).toBe('not_found')
    expect(prisma.message.findMany).not.toHaveBeenCalled()
  })

  it('reads a PROJECT_CHAT on a project they are a member of', async () => {
    prisma.conversation.findUnique.mockResolvedValue(conversation('PROJECT_CHAT'))
    access.canAccessChannelOrProjectChat.mockResolvedValue(true)
    prisma.project.findFirst.mockResolvedValue({ id: projectId })
    const result = await getMessagesTool.run({ conversationId }, ctx(role))
    expect(result.ok).toBe(true)
    expect(prisma.project.findFirst.mock.calls[0][0].where).toEqual(
      expect.objectContaining({
        id: projectId,
        deletedAt: null,
        members: { some: { userId: 'user-1' } },
      }),
    )
  })

  it('who created the project or is assigned to its account but is not a member cannot read its PROJECT_CHAT', async () => {
    prisma.conversation.findUnique.mockResolvedValue(conversation('PROJECT_CHAT'))
    access.canAccessChannelOrProjectChat.mockResolvedValue(true)
    prisma.project.findFirst.mockResolvedValue(null)
    const result = await getMessagesTool.run({ conversationId }, ctx(role))
    expect((result as { error: { code: string } }).error.code).toBe('not_found')
    expect(prisma.message.findMany).not.toHaveBeenCalled()
  })

  it('gets chat attachment metadata without download links', async () => {
    prisma.conversation.findUnique.mockResolvedValue(conversation('PROJECT_CHAT'))
    access.canAccessChannelOrProjectChat.mockResolvedValue(true)
    prisma.project.findFirst.mockResolvedValue({ id: projectId })
    prisma.message.count.mockResolvedValue(1)
    prisma.message.findMany.mockResolvedValue([messageWithAttachment()])
    const result = await getMessagesTool.run({ conversationId }, ctx(role))
    const items = (result as { data: { items: { attachments: Record<string, unknown>[] }[] } }).data
      .items
    expect(items[0].attachments[0]).toEqual(
      expect.objectContaining({ id: 'att-1', fileName: 'invoice.pdf', url: null }),
    )
    expect(presign.presignAttachmentUrl).not.toHaveBeenCalled()
  })
})

describe('get_messages other roles', () => {
  it('BD reading IMPORTED still uses the account check', async () => {
    prisma.conversation.findUnique.mockResolvedValue(conversation('IMPORTED'))
    prisma.account.findFirst.mockResolvedValue({ id: accountId })
    const result = await getMessagesTool.run({ conversationId }, ctx('BD'))
    expect(result.ok).toBe(true)
    expect(prisma.account.findFirst).toHaveBeenCalled()
  })
})
