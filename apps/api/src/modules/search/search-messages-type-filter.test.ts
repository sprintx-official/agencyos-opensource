import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Prisma } from '@prisma/client'

const captured = vi.hoisted(() => ({ queries: [] as Prisma.Sql[] }))

vi.mock('../../shared/lib/fts-query', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../shared/lib/fts-query')>()
  return {
    ...actual,
    runFtsQuery: async (query: Prisma.Sql) => {
      captured.queries.push(query)
      return { items: [], totalCount: 0, hasMore: false }
    },
  }
})

import { searchMessages } from './search-messages.service'

beforeEach(() => {
  captured.queries = []
})

describe('searchMessages conversationTypes', () => {
  it('limits hits to the given conversation types', async () => {
    await searchMessages({
      query: 'login',
      userId: 'builder-1',
      role: 'BUILDER',
      conversationTypes: ['PROJECT_CHAT'],
    })
    const query = captured.queries[0]
    expect(query.sql).toContain('c.type::text IN (')
    expect(query.values).toContain('PROJECT_CHAT')
    expect(query.values).not.toContain('CHANNEL')
  })

  it.each(['BUILDER', 'TEAM_LEAD'])(
    '%s project chat access is membership only, on live projects',
    async (role) => {
      await searchMessages({ query: 'login', userId: 'user-1', role })
      const sql = captured.queries[0].sql
      expect(sql).toContain('project_members')
      expect(sql).not.toContain('account_assignments')
      expect(sql).not.toContain('p."createdById"')
      expect(sql).toContain('p."deletedAt" IS NULL')
      expect(sql).not.toContain('AND FALSE')
    },
  )

  it('BD project chat access is unchanged', async () => {
    await searchMessages({ query: 'login', userId: 'bd-1', role: 'BD' })
    expect(captured.queries[0].sql).toContain('account_assignments')
  })

  it('adds no type filter when conversationTypes is omitted', async () => {
    await searchMessages({ query: 'login', userId: 'bd-1', role: 'BD' })
    expect(captured.queries[0].sql).not.toContain('c.type::text IN (')
  })
})
