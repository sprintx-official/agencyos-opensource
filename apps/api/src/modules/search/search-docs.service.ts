import { Prisma } from '@prisma/client'
import {
  clampLimit,
  ftsHeadlineConfig,
  ftsHeadlineExpr,
  ftsMatchClause,
  ftsRankExpr,
  runFtsQuery,
} from '../../shared/lib/fts-query'
import { agencyOsEntityUrl } from '../mcp/lib/app-url'

export interface SearchDocsArgs {
  query: string
  userId: string
  role: string
  accountId?: string
  projectId?: string
  dateFrom?: Date
  dateTo?: Date
  limit?: number
}

export interface DocHit {
  docId: string
  appUrl: string
  title: string
  accountId: string | null
  projectId: string | null
  deliverableId: string | null
  updatedAt: string
  snippet: string
  score: number
}

function docAccessClause(userId: string, role: string): Prisma.Sql {
  if (role === 'OWNER') return Prisma.sql``
  return Prisma.sql`AND (
    d."createdById" = ${userId}
    OR EXISTS (
      SELECT 1 FROM doc_shares ds
      WHERE ds."docId" = d.id AND ds."userId" = ${userId}
    )
    OR EXISTS (
      SELECT 1 FROM doc_tag_assignments dta
      JOIN doc_tag_shares dts ON dts."tagId" = dta."tagId" AND dts."userId" = ${userId}
      WHERE dta."docId" = d.id
    )
  )`
}

export async function searchDocs(args: SearchDocsArgs): Promise<{
  items: DocHit[]
  totalCount: number
  hasMore: boolean
}> {
  const limit = clampLimit(args.limit)
  const filters: Prisma.Sql[] = []
  if (args.accountId) filters.push(Prisma.sql`d."accountId" = ${args.accountId}`)
  if (args.projectId) filters.push(Prisma.sql`d."projectId" = ${args.projectId}`)
  if (args.dateFrom) filters.push(Prisma.sql`d."updatedAt" >= ${args.dateFrom}`)
  if (args.dateTo) filters.push(Prisma.sql`d."updatedAt" <= ${args.dateTo}`)
  const where = filters.length > 0 ? Prisma.sql`AND ${Prisma.join(filters, ' AND ')}` : Prisma.sql``
  const access = docAccessClause(args.userId, args.role)

  const vectors = [
    { english: Prisma.sql`d.search_vector_english`, simple: Prisma.sql`d.search_vector_simple` },
  ]
  const headline = ftsHeadlineConfig(Prisma.sql`d.search_vector_english`, args.query)

  type Row = {
    docId: string
    title: string
    accountId: string | null
    projectId: string | null
    deliverableId: string | null
    updatedAt: Date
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
      d.id            AS "docId",
      d.title         AS "title",
      d."accountId"   AS "accountId",
      d."projectId"   AS "projectId",
      d."deliverableId" AS "deliverableId",
      d."updatedAt"   AS "updatedAt",
      ${ftsHeadlineExpr(headline, Prisma.sql`coalesce(d."searchText", '') || ' ' || coalesce(d.title, '')`, args.query)} AS snippet,
      ${ftsRankExpr(vectors, args.query)} AS score,
      COUNT(*) OVER()::bigint AS "totalCount"
    FROM docs d
    WHERE
      d."deletedAt" IS NULL
      AND ${ftsMatchClause(vectors, args.query)}
      ${access}
      ${where}
    ORDER BY score DESC, d."updatedAt" DESC
    LIMIT ${limit + 1}
  `,
    limit,
  )

  return {
    items: sliced.map((r) => ({
      docId: r.docId,
      appUrl: agencyOsEntityUrl({ type: 'doc', id: r.docId }),
      title: r.title,
      accountId: r.accountId,
      projectId: r.projectId,
      deliverableId: r.deliverableId,
      updatedAt: r.updatedAt.toISOString(),
      snippet: r.snippet ?? '',
      score: Number(r.score),
    })),
    totalCount,
    hasMore,
  }
}
