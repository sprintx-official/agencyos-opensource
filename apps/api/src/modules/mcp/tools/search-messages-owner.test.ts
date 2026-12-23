import { beforeEach, describe, expect, it, vi } from 'vitest'

const search = vi.hoisted(() => ({ messages: vi.fn() }))

vi.mock('../../search/search-messages.service', () => ({ searchMessages: search.messages }))
vi.mock('../mcp.audit', () => ({ writeAuditLog: vi.fn() }))

import { searchMessagesTool } from './search-messages'

function ownerCtx(scopes: string[]) {
  return { patId: 'pat-1', userId: 'user-1', role: 'OWNER', scopes }
}

beforeEach(() => {
  vi.clearAllMocks()
  search.messages.mockResolvedValue({ items: [], totalCount: 0, hasMore: false })
})

describe('search_messages on owner connections', () => {
  it('searches DMs and channels for a personal owner connection', async () => {
    await searchMessagesTool.run({ query: 'deadline' }, ownerCtx(['bd:read']))

    expect(search.messages).toHaveBeenCalledWith(
      expect.objectContaining({
        conversationTypes: ['IMPORTED', 'PROJECT_CHAT', 'CHANNEL', 'DIRECT'],
      }),
    )
  })

  it('keeps restricted owner connections to client and project chats', async () => {
    await searchMessagesTool.run({ query: 'deadline' }, ownerCtx(['bd:read', 'bd:redact-finance']))

    expect(search.messages).toHaveBeenCalledWith(
      expect.objectContaining({ conversationTypes: ['IMPORTED', 'PROJECT_CHAT'] }),
    )
  })
})
