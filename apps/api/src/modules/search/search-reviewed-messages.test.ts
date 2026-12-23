import { describe, expect, it, vi } from 'vitest'
import { Prisma } from '@prisma/client'
import { prismaHard } from '../../shared/lib/prisma'
import { createAgentReview, suggestAgentReview } from '../import/import.agent-review'

const contextId = '00000000-0000-4000-8000-000000000001'

vi.mock('../../shared/lib/fts-query', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../shared/lib/fts-query')>()
  return {
    ...actual,
    runFtsQuery: async (query: Prisma.Sql, limit: number) => {
      const source = ['Commercial price $5000', 'Budget $5000'].map((secret, index) => {
        const content = `Build login. ${secret}`
        const suggested = suggestAgentReview(content, [secret])
        return {
          id: `message-${index}`,
          content,
          metadata: {
            agentReview: createAgentReview(content, { ...suggested, approved: true }, 'reviewer'),
          },
        }
      })
      const rows = (await prismaHard.$queryRaw(Prisma.sql`
      WITH messages AS (
        SELECT x.*, ${contextId}::text AS "conversationId", NULL::text AS "accountId", NULL::text AS "projectId",
          NULL::timestamp AS "deletedAt", CURRENT_TIMESTAMP AS "sentAt", NULL::text AS "senderId",
          NULL::text AS "accountContactId", 'Client'::text AS "externalSenderName",
          to_tsvector('english', x.content) AS search_vector_english,
          to_tsvector('simple', x.content) AS search_vector_simple
        FROM jsonb_to_recordset(${JSON.stringify(source)}::jsonb) AS x(id text, content text, metadata jsonb)
      ), conversations AS (
        SELECT ${contextId}::text AS id, 'IMPORTED'::text AS type, NULL::text AS title, NULL::timestamp AS "deletedAt"
      ), users AS (SELECT NULL::text AS id, NULL::text AS "firstName", NULL::text AS "lastName" WHERE false),
      account_contacts AS (SELECT NULL::text AS id, NULL::text AS name WHERE false)
      ${query}
    `)) as Array<{ totalCount: bigint }>
      return {
        items: rows.slice(0, limit),
        totalCount: Number(rows[0]?.totalCount ?? 0),
        hasMore: rows.length > limit,
      }
    },
  }
})
import { searchMessages } from './search-messages.service'

describe.skipIf(process.env.RUN_REDACTION_DB_TESTS !== '1')(
  'reviewed message search SQL (read only)',
  () => {
    it('returns identical search results for identical reviewed text regardless of hidden original words', async () => {
      const result = await searchMessages({
        userId: contextId,
        role: 'OWNER',
        query: 'commercial',
        agentSafe: true,
      })
      expect(result.totalCount).toBe(2)
      expect(result.items).toHaveLength(2)
      expect(result.items.every((item) => !item.snippet.includes('5000'))).toBe(true)
      const hidden = await searchMessages({
        userId: contextId,
        role: 'OWNER',
        query: '5000',
        agentSafe: true,
      })
      expect(hidden.totalCount).toBe(0)
    })
  },
)
