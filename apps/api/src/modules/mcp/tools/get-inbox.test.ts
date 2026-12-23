import { beforeEach, describe, expect, it, vi } from 'vitest'

const list = vi.hoisted(() => ({ listConversations: vi.fn() }))
const prisma = vi.hoisted(() => ({ message: { findMany: vi.fn() } }))

vi.mock('../../import/import.conversations-list-service', () => list)
vi.mock('../../../shared/lib/prisma', () => ({ prisma }))
vi.mock('../mcp.audit', () => ({ writeAuditLog: vi.fn() }))

import { getInboxTool } from './get-inbox'

const owner = { patId: 'p', userId: 'u1', role: 'OWNER', scopes: ['bd:read'] }

function dmRow() {
  return {
    id: 'c1',
    type: 'DIRECT',
    title: null,
    isPinned: false,
    unreadCount: 2,
    members: [
      { userId: 'u1', user: { id: 'u1', firstName: 'Sam', lastName: 'Brooks', avatarUrl: null } },
      { userId: 'u2', user: { id: 'u2', firstName: 'Henry', lastName: 'Ali', avatarUrl: null } },
    ],
    lastMessage: {
      id: 'm1',
      content: 'x'.repeat(400),
      sentAt: new Date('2026-11-27T10:00:00.000Z'),
      senderType: 'TEAM_MEMBER',
      externalSenderName: null,
    },
  }
}

describe('get_inbox', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    list.listConversations.mockResolvedValue({ data: [], total: 0 })
    prisma.message.findMany.mockResolvedValue([])
  })

  it('refuses connections without full owner read access', async () => {
    const result = await getInboxTool.run(
      {},
      { ...owner, scopes: ['bd:read', 'bd:redact-finance'] },
    )

    expect(result).toMatchObject({ ok: false, error: { code: 'access_denied' } })
    expect(list.listConversations).not.toHaveBeenCalled()
  })

  it('maps type and filter to the list service', async () => {
    await getInboxTool.run({ type: 'dm', filter: 'unread' }, owner)

    expect(list.listConversations).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'u1',
        role: 'OWNER',
        types: ['DIRECT'],
        filter: 'unread',
        page: 1,
        limit: 25,
      }),
    )
  })

  it('titles a DM with the other person and resolves the last sender', async () => {
    list.listConversations.mockResolvedValue({ data: [dmRow()], total: 1 })
    prisma.message.findMany.mockResolvedValue([
      {
        id: 'm1',
        senderType: 'TEAM_MEMBER',
        externalSenderName: null,
        sender: { firstName: 'Henry', lastName: 'Ali' },
        accountContact: null,
      },
    ])

    const result = await getInboxTool.run({}, owner)
    if (!result.ok) throw new Error('expected ok')
    const item = (
      result.data as {
        items: Array<{
          title: string
          lastMessage: { senderName: string; preview: string }
          members: unknown
          appUrl: string
        }>
      }
    ).items[0]

    expect(item.title).toBe('Henry Ali')
    expect(item.lastMessage.senderName).toBe('Henry Ali')
    expect(item.lastMessage.preview).toHaveLength(300)
    expect(item.members).toEqual([
      { userId: 'u1', name: 'Sam Brooks' },
      { userId: 'u2', name: 'Henry Ali' },
    ])
    expect(item.appUrl).toMatch(/\/conversations\/c1$/)
  })

  it('names imported client chats by account, project and platform', async () => {
    list.listConversations.mockResolvedValue({
      data: [
        {
          id: 'c2',
          type: 'IMPORTED',
          title: null,
          isPinned: false,
          unreadCount: 1,
          members: [],
          platform: 'UPWORK',
          account: { id: 'a1', name: 'Acme Corp' },
          project: { id: 'p1', name: 'Website Rebuild' },
          lastMessage: null,
        },
      ],
      total: 1,
    })

    const result = await getInboxTool.run({}, owner)

    expect(result).toMatchObject({
      ok: true,
      data: {
        items: [
          {
            title: 'Acme Corp',
            accountName: 'Acme Corp',
            projectName: 'Website Rebuild',
            platform: 'UPWORK',
          },
        ],
      },
    })
  })

  it('marks the last message as yours when you sent it', async () => {
    list.listConversations.mockResolvedValue({ data: [dmRow()], total: 1 })
    prisma.message.findMany.mockResolvedValue([
      {
        id: 'm1',
        senderId: 'u1',
        senderType: 'TEAM_MEMBER',
        externalSenderName: null,
        sender: { firstName: 'Sam', lastName: 'Brooks' },
        accountContact: null,
      },
    ])

    const result = await getInboxTool.run({}, owner)

    expect(result).toMatchObject({
      ok: true,
      data: { items: [{ lastMessage: { senderName: 'Sam Brooks', fromMe: true } }] },
    })
  })

  it('reports the next page', async () => {
    list.listConversations.mockResolvedValue({ data: [], total: 30 })

    const result = await getInboxTool.run({}, owner)

    expect(result).toMatchObject({ ok: true, data: { hasMore: true, nextPage: 2, totalCount: 30 } })
  })
})
