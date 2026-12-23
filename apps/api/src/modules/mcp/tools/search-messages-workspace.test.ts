import { beforeEach, describe, expect, it, vi } from 'vitest'

const search = vi.hoisted(() => ({ messages: vi.fn() }))

vi.mock('../../search/search-messages.service', () => ({ searchMessages: search.messages }))
vi.mock('../mcp.audit', () => ({ writeAuditLog: vi.fn() }))

import { searchMessagesTool } from './search-messages'

const uuid = '00000000-0000-4000-8000-000000000041'

function ctx(role: string) {
  return { patId: 'pat-1', userId: 'user-1', role, scopes: ['bd:read'] }
}

beforeEach(() => {
  vi.clearAllMocks()
  search.messages.mockResolvedValue({ items: [], totalCount: 0, hasMore: false })
})

describe.each(['BUILDER', 'TEAM_LEAD'])('search_messages %s rules', (role) => {
  it('search is limited to PROJECT_CHAT', async () => {
    await searchMessagesTool.run({ query: 'login bug' }, ctx(role))
    expect(search.messages).toHaveBeenCalledWith(
      expect.objectContaining({ conversationTypes: ['PROJECT_CHAT'] }),
    )
  })

  it('search keeps the type filter with a conversationId', async () => {
    await searchMessagesTool.run({ query: 'x', conversationId: uuid }, ctx(role))
    expect(search.messages).toHaveBeenCalledWith(
      expect.objectContaining({ conversationId: uuid, conversationTypes: ['PROJECT_CHAT'] }),
    )
  })

  it('cannot filter by accountId', async () => {
    const result = await searchMessagesTool.run({ query: 'x', accountId: uuid }, ctx(role))
    expect((result as { ok: boolean; error: { code: string } }).error.code).toBe('access_denied')
    expect(search.messages).not.toHaveBeenCalled()
  })
})

describe('search_messages other roles', () => {
  it.each(['BD', 'BD_MANAGER', 'BD_INTERN'])(
    '%s search covers only client chats and project chats',
    async (role) => {
      await searchMessagesTool.run({ query: 'x' }, ctx(role))
      expect(search.messages.mock.calls[0][0].conversationTypes).toEqual([
        'IMPORTED',
        'PROJECT_CHAT',
      ])
    },
  )
})
