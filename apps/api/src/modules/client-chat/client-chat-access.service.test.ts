import { beforeEach, describe, expect, it, vi } from 'vitest'

const prismaMock = vi.hoisted(() => ({
  clientChatContact: { findUnique: vi.fn() },
  conversation: { findFirst: vi.fn() },
}))

vi.mock('../../shared/lib/prisma', () => ({ prisma: prismaMock }))

import {
  canClientMessageTeamMember,
  hasClientDirectConversationAccess,
} from './client-chat-access.service'

describe('client chat access', () => {
  beforeEach(() => vi.clearAllMocks())

  it('allows a client to message an explicitly approved team member', async () => {
    prismaMock.clientChatContact.findUnique.mockResolvedValue({
      clientUserId: 'client-1',
      teamUserId: 'team-1',
    })

    await expect(canClientMessageTeamMember('client-1', 'team-1')).resolves.toBe(true)
  })

  it('denies a client without an explicit team contact', async () => {
    prismaMock.clientChatContact.findUnique.mockResolvedValue(null)

    await expect(canClientMessageTeamMember('client-1', 'team-2')).resolves.toBe(false)
  })

  it('allows only a direct conversation with an approved team member', async () => {
    prismaMock.conversation.findFirst.mockResolvedValue({
      id: 'direct-1',
      members: [{ userId: 'client-1' }, { userId: 'team-1' }],
    })
    prismaMock.clientChatContact.findUnique.mockResolvedValue({
      clientUserId: 'client-1',
      teamUserId: 'team-1',
    })

    await expect(hasClientDirectConversationAccess('client-1', 'direct-1')).resolves.toBe(true)
  })
})
