import { Prisma } from '@prisma/client'
import { isBdEquivalent } from '@agencyos/types'
import {
  clampLimit,
  ftsHeadlineConfig,
  ftsHeadlineExpr,
  ftsMatchClause,
  ftsRankExpr,
  runFtsQuery,
} from '../../shared/lib/fts-query'

export interface SearchMeetingsArgs {
  query: string
  userId: string
  role: string
  accountId?: string
  projectId?: string
  dateFrom?: Date
  dateTo?: Date
  limit?: number
}

export interface MeetingHit {
  meetingId: string
  title: string
  startTime: string
  meetingType: string
  accountId: string | null
  projectId: string | null
  snippet: string
  score: number
}

function ownAccount(alias: string, column: Prisma.Sql, userId: string): Prisma.Sql {
  return Prisma.sql`EXISTS (
    SELECT 1 FROM accounts ${Prisma.raw(alias)}
    WHERE ${Prisma.raw(alias)}.id = ${column}
      AND ${Prisma.raw(alias)}."deletedAt" IS NULL
      AND (
        ${Prisma.raw(alias)}."createdById" = ${userId}
        OR EXISTS (
          SELECT 1 FROM account_assignments aa
          WHERE aa."accountId" = ${Prisma.raw(alias)}.id AND aa."userId" = ${userId}
        )
      )
  )`
}

function meetingAccessClause(userId: string, role: string): Prisma.Sql {
  if (role === 'OWNER' || role === 'BD_MANAGER') return Prisma.sql``
  if (!isBdEquivalent(role)) return Prisma.sql`AND FALSE`
  return Prisma.sql`AND (
    m."createdById" = ${userId}
    OR EXISTS (
      SELECT 1 FROM meeting_attendees ma
      WHERE ma."meetingId" = m.id AND ma."userId" = ${userId}
    )
    OR ${ownAccount('a', Prisma.sql`m."accountId"`, userId)}
    OR EXISTS (
      SELECT 1 FROM projects p
      WHERE p.id = m."projectId"
        AND p."deletedAt" IS NULL
        AND (
          p."createdById" = ${userId}
          OR EXISTS (
            SELECT 1 FROM project_members pm
            WHERE pm."projectId" = p.id AND pm."userId" = ${userId}
          )
          OR ${ownAccount('pa', Prisma.sql`p."accountId"`, userId)}
        )
    )
  )`
}

export async function searchMeetings(args: SearchMeetingsArgs): Promise<{
  items: MeetingHit[]
  totalCount: number
  hasMore: boolean
}> {
  const limit = clampLimit(args.limit)
  const filters: Prisma.Sql[] = []
  if (args.accountId) filters.push(Prisma.sql`m."accountId" = ${args.accountId}`)
  if (args.projectId) filters.push(Prisma.sql`m."projectId" = ${args.projectId}`)
  if (args.dateFrom) filters.push(Prisma.sql`m."startTime" >= ${args.dateFrom}`)
  if (args.dateTo) filters.push(Prisma.sql`m."startTime" <= ${args.dateTo}`)
  const where = filters.length > 0 ? Prisma.sql`AND ${Prisma.join(filters, ' AND ')}` : Prisma.sql``
  const access = meetingAccessClause(args.userId, args.role)

  const vectors = [
    { english: Prisma.sql`m.search_vector_english`, simple: Prisma.sql`m.search_vector_simple` },
  ]
  const headline = ftsHeadlineConfig(Prisma.sql`m.search_vector_english`, args.query)

  type Row = {
    meetingId: string
    title: string
    startTime: Date
    meetingType: string
    accountId: string | null
    projectId: string | null
    snippet: string
    score: number
    totalCount: bigint
  }

  const {
    items: sliced,
    totalCount,
    hasMore,
  } = await runFtsQuery<Row>(
    Prisma.sql`
    SELECT
      m.id          AS "meetingId",
      m.title       AS "title",
      m."startTime" AS "startTime",
      m."meetingType"::text AS "meetingType",
      m."accountId" AS "accountId",
      m."projectId" AS "projectId",
      ${ftsHeadlineExpr(headline, Prisma.sql`coalesce(m."keyOutcomes", '') || ' ' || coalesce(m."transcript", '')`, args.query)} AS snippet,
      ${ftsRankExpr(vectors, args.query)} AS score,
      COUNT(*) OVER()::bigint AS "totalCount"
    FROM meetings m
    WHERE
      m."deletedAt" IS NULL
      AND ${ftsMatchClause(vectors, args.query)}
      ${access}
      ${where}
    ORDER BY score DESC, m."startTime" DESC
    LIMIT ${limit + 1}
  `,
    limit,
  )

  return {
    items: sliced.map((r) => ({
      meetingId: r.meetingId,
      title: r.title,
      startTime: r.startTime.toISOString(),
      meetingType: r.meetingType,
      accountId: r.accountId,
      projectId: r.projectId,
      snippet: r.snippet ?? '',
      score: Number(r.score),
    })),
    totalCount,
    hasMore,
  }
}
