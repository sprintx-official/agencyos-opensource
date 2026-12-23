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

import { searchDocs } from './search-docs.service'

beforeEach(() => {
  captured.queries = []
})

describe('searchDocs access', () => {
  it.each(['BD', 'BD_MANAGER', 'BD_INTERN', 'BUILDER', 'TEAM_LEAD'])(
    '%s matches only created, directly shared or tag-shared docs',
    async (role) => {
      await searchDocs({ query: 'budget', userId: 'user-1', role })
      const { sql, values } = captured.queries[0]
      expect(sql).not.toContain('project_members')
      expect(sql).toContain('d."createdById" =')
      expect(sql).toContain('doc_shares')
      expect(sql).toContain('doc_tag_assignments')
      expect(sql).toContain('doc_tag_shares')
      expect(values.filter((value) => value === 'user-1')).toHaveLength(3)
    },
  )

  it('OWNER search has no access clause', async () => {
    await searchDocs({ query: 'budget', userId: 'owner-1', role: 'OWNER' })
    const { sql } = captured.queries[0]
    expect(sql).not.toContain('doc_shares')
    expect(sql).not.toContain('project_members')
  })
})
