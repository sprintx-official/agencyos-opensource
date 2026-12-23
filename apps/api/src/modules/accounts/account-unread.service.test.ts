import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '../../shared/lib/prisma'
import { getUnreadConversationIds } from '../import/import.conversations-list-service'
import { accountIdsWithUnread } from './account-unread.service'

vi.mock('../../shared/lib/prisma', () => ({
  prisma: { conversation: { findMany: vi.fn() } },
}))

vi.mock('../import/import.conversations-list-service', () => ({
  getUnreadConversationIds: vi.fn(),
}))

vi.mock('../../shared/lib/logger', () => ({
  logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() },
}))

describe('accountIdsWithUnread', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns an empty set when no account ids are given', async () => {
    const result = await accountIdsWithUnread([], 'user-1')
    expect(result.size).toBe(0)
    expect(getUnreadConversationIds).not.toHaveBeenCalled()
  })

  it('returns an empty set when the user has nothing unread', async () => {
    vi.mocked(getUnreadConversationIds).mockResolvedValue([])

    const result = await accountIdsWithUnread(['account-1'], 'user-1')

    expect(result.size).toBe(0)
    expect(prisma.conversation.findMany).not.toHaveBeenCalled()
  })

  it('maps unread conversations to their account, directly or through a project', async () => {
    vi.mocked(getUnreadConversationIds).mockResolvedValue(['conv-1', 'conv-2', 'conv-3'])
    vi.mocked(prisma.conversation.findMany).mockResolvedValue([
      { accountId: 'account-1', project: null },
      { accountId: null, project: { accountId: 'account-2' } },
      { accountId: null, project: null },
    ] as never)

    const result = await accountIdsWithUnread(['account-1', 'account-2', 'account-3'], 'user-1')

    expect([...result].sort()).toEqual(['account-1', 'account-2'])
  })

  it('treats a lookup failure as nothing unread rather than throwing', async () => {
    vi.mocked(getUnreadConversationIds).mockRejectedValue(new Error('db down'))

    const result = await accountIdsWithUnread(['account-1'], 'user-1')

    expect(result.size).toBe(0)
  })
})
