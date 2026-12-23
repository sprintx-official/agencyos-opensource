import { describe, expect, it } from 'vitest'
import { Prisma } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { agentMessageBodySql } from './import.agent-review-sql'
import { agentMessageContent, createAgentReview, suggestAgentReview } from './import.agent-review'

describe.skipIf(process.env.RUN_REDACTION_DB_TESTS !== '1')(
  'agent review PostgreSQL projection (read only)',
  () => {
    async function project(content: string, metadata: unknown, type = 'IMPORTED') {
      const rows = (await prisma.$queryRaw(Prisma.sql`
      WITH m AS (SELECT ${content}::text AS content, ${JSON.stringify(metadata)}::jsonb AS metadata),
        c AS (SELECT ${type}::text AS type)
      SELECT ${agentMessageBodySql()} AS body FROM m CROSS JOIN c
    `)) as Array<{ body: string | null }>
      return rows[0].body
    }

    it('matches server masking for empty, repeated, Unicode and overlapping redactions', async () => {
      for (const [content, quotes] of [
        ['🚀 Build login. Client pays $2,000. Ship Friday.', ['Client pays $2,000.']],
        ['Pay $50. Then pay $50.', ['pay $50.', 'Pay $50.']],
        ['Build login. No commercial information.', []],
      ] as Array<[string, string[]]>) {
        const input = suggestAgentReview(content, quotes)
        const metadata = {
          agentReview: createAgentReview(content, { ...input, approved: true }, 'reviewer'),
        }
        expect(await project(content, metadata)).toBe(
          agentMessageContent({ content, metadata, conversationType: 'IMPORTED' }),
        )
      }
    })

    it('withholds legacy, unapproved, stale and malformed records', async () => {
      const content = 'Budget is $200. Build login.'
      const valid = createAgentReview(content, { redactions: [], approved: true }, 'reviewer')
      for (const review of [
        null,
        {},
        { ...valid, status: 'pending' },
        { ...valid, contentDigest: 'stale' },
        { ...valid, redactions: [{ start: -1, end: 4 }] },
        { ...valid, redactions: [{ start: 3, end: 999 }] },
        { ...valid, redactions: [{ start: 'invalid', end: 4 }] },
      ])
        expect(await project(content, { agentReview: review })).toBeNull()
      expect(await project(content, null, 'PROJECT_CHAT')).toBe(content)
    })

    it('does not match or count a search term contained only in a hidden passage', async () => {
      const content = 'Build login. Client budget is two thousand dollars.'
      const review = suggestAgentReview(content, ['Client budget is two thousand dollars.'])
      const metadata = {
        agentReview: createAgentReview(content, { ...review, approved: true }, 'reviewer'),
      }
      const rows = (await prisma.$queryRaw(Prisma.sql`
      WITH m AS (SELECT ${content}::text AS content, ${JSON.stringify(metadata)}::jsonb AS metadata),
        c AS (SELECT 'IMPORTED'::text AS type), safe AS (SELECT ${agentMessageBodySql()} AS body FROM m CROSS JOIN c)
      SELECT to_tsvector('english', body) @@ plainto_tsquery('english', 'thousand') AS hidden,
        to_tsvector('english', body) @@ plainto_tsquery('english', 'login') AS allowed FROM safe
    `)) as Array<{ hidden: boolean; allowed: boolean }>
      expect(rows[0]).toEqual({ hidden: false, allowed: true })
    })
  },
)
