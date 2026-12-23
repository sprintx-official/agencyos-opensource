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

import { searchMeetings } from './search-meetings.service'

beforeEach(() => {
  captured.queries = []
})

describe('searchMeetings access', () => {
  it.each(['BD', 'BD_INTERN'])(
    '%s matches only meetings they created, attended, or on their accounts or projects',
    async (role) => {
      await searchMeetings({ query: 'pricing', userId: 'user-1', role })
      const { sql } = captured.queries[0]
      expect(sql).toContain('m."createdById" =')
      expect(sql).toContain('meeting_attendees')
      expect(sql).toContain('account_assignments')
      expect(sql).toContain('project_members')
      expect(sql).toContain('p."deletedAt" IS NULL')
      expect(sql).not.toContain('AND FALSE')
    },
  )

  it.each(['OWNER', 'BD_MANAGER'])('%s keeps an unrestricted search', async (role) => {
    await searchMeetings({ query: 'pricing', userId: 'user-1', role })
    const { sql } = captured.queries[0]
    expect(sql).not.toContain('meeting_attendees')
    expect(sql).not.toContain('AND FALSE')
  })

  it.each(['BUILDER', 'TEAM_LEAD', 'HR', 'CLIENT'])('%s matches nothing', async (role) => {
    await searchMeetings({ query: 'pricing', userId: 'user-1', role })
    expect(captured.queries[0].sql).toContain('AND FALSE')
  })
})
