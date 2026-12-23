import { beforeEach, describe, expect, it, vi } from 'vitest'

const prismaMock = vi.hoisted(() => ({
  conversation: { findUnique: vi.fn() },
  conversationMember: { findUnique: vi.fn() },
}))

const clientChatAccessMock = vi.hoisted(() => ({
  hasClientDirectConversationAccess: vi.fn(),
}))

const projectAccessMock = vi.hoisted(() => ({ checkProjectAccess: vi.fn() }))

vi.mock('./prisma', () => ({ prisma: prismaMock }))
vi.mock('../access/project-access', () => projectAccessMock)
vi.mock('../../modules/client-chat/client-chat-access.service', () => clientChatAccessMock)

import { checkConversationAccess } from './conversation-access'

describe('checkConversationAccess', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    projectAccessMock.checkProjectAccess.mockResolvedValue(true)
    prismaMock.conversation.findUnique.mockResolvedValue({
      id: 'channel-1',
      type: 'CHANNEL',
      projectId: null,
      accountId: null,
      deletedAt: null,
    })
  })

  it('allows a BD Manager to read an unassigned account import', async () => {
    prismaMock.conversation.findUnique.mockResolvedValue({
      id: 'imported-1',
      type: 'IMPORTED',
      projectId: null,
      accountId: 'other-account',
      deletedAt: null,
    })
    await expect(
      checkConversationAccess('manager', 'BD_MANAGER', 'imported-1', 'read'),
    ).resolves.toMatchObject({ ok: true })
    await expect(
      checkConversationAccess('manager', 'BD_MANAGER', 'imported-1', 'write'),
    ).resolves.toMatchObject({ ok: false, reason: 'not-supported' })
  })

  it('denies a BD Manager private channel without membership', async () => {
    prismaMock.conversationMember.findUnique.mockResolvedValue(null)
    await expect(
      checkConversationAccess('manager', 'BD_MANAGER', 'channel-1', 'read'),
    ).resolves.toMatchObject({ ok: false, reason: 'forbidden' })
  })

  it('denies an organization owner without channel membership', async () => {
    prismaMock.conversationMember.findUnique.mockResolvedValue(null)

    await expect(
      checkConversationAccess('owner-1', 'OWNER', 'channel-1', 'read'),
    ).resolves.toMatchObject({ ok: false, reason: 'forbidden' })
  })

  it('allows an organization owner with channel membership', async () => {
    prismaMock.conversationMember.findUnique.mockResolvedValue({ id: 'member-row-1' })

    await expect(
      checkConversationAccess('owner-1', 'OWNER', 'channel-1', 'write'),
    ).resolves.toMatchObject({ ok: true })
  })

  it('denies a client project chat despite project access', async () => {
    prismaMock.conversation.findUnique.mockResolvedValue({
      id: 'project-chat-1',
      type: 'PROJECT_CHAT',
      projectId: 'project-1',
      accountId: null,
      deletedAt: null,
    })

    await expect(
      checkConversationAccess('client-1', 'CLIENT', 'project-chat-1', 'read'),
    ).resolves.toMatchObject({ ok: false, reason: 'forbidden' })
  })

  it('allows a client channel only with conversation membership', async () => {
    prismaMock.conversationMember.findUnique.mockResolvedValue({ id: 'member-row-1' })

    await expect(
      checkConversationAccess('client-1', 'CLIENT', 'channel-1', 'read'),
    ).resolves.toMatchObject({ ok: true })
  })

  it('requires an explicit contact grant for a client direct conversation', async () => {
    prismaMock.conversation.findUnique.mockResolvedValue({
      id: 'direct-1',
      type: 'DIRECT',
      projectId: null,
      accountId: null,
      deletedAt: null,
    })
    prismaMock.conversationMember.findUnique.mockResolvedValue({ id: 'member-row-1' })
    clientChatAccessMock.hasClientDirectConversationAccess.mockResolvedValue(false)

    await expect(
      checkConversationAccess('client-1', 'CLIENT', 'direct-1', 'write'),
    ).resolves.toMatchObject({ ok: false, reason: 'forbidden' })
  })
})
