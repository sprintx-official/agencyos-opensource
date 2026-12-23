import { beforeEach, describe, expect, it, vi } from 'vitest'

const prismaMock = vi.hoisted(() => ({
  conversationMember: { findMany: vi.fn() },
  projectMember: { findMany: vi.fn() },
  user: { findMany: vi.fn() },
}))

vi.mock('../lib/prisma', () => ({ prisma: prismaMock }))

import { getConversationViewerIds } from './conversation-broadcast'

describe('getConversationViewerIds', () => {
  beforeEach(() => vi.clearAllMocks())

  it('broadcasts channel updates only to explicit members', async () => {
    prismaMock.conversationMember.findMany.mockResolvedValue([
      { userId: 'member-1' },
      { userId: 'member-2' },
    ])

    await expect(
      getConversationViewerIds({
        id: 'channel-1',
        type: 'CHANNEL',
        projectId: null,
        accountId: null,
        deletedAt: null,
      }),
    ).resolves.toEqual(['member-1', 'member-2'])
    expect(prismaMock.user.findMany).not.toHaveBeenCalled()
  })
})
