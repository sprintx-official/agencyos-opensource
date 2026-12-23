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
import { agencyOsEntityUrl } from '../mcp/lib/app-url'

export interface SearchArgs {
  query: string
  userId: string
  role: string
  accountId?: string
  projectId?: string
  mimeType?: string
  dateFrom?: Date
  dateTo?: Date
  limit?: number
  agentSafe?: boolean
}

export interface SearchHit {
  attachmentId: string
  appUrl: string
  fileName: string
  mimeType: string
  accountId: string | null
  projectId: string | null
  snippet: string
  score: number
  extractionStatus: string
  manifestPreview: { figureCount: number; transcript: boolean; main: boolean }
}

// Mirrors buildFileListWhere()
function bdAccessClause(userId: string, role: string): Prisma.Sql {
  if (role === 'OWNER' || isBdEquivalent(role)) return Prisma.sql``
  return Prisma.sql`AND (
    a."uploadedById" = ${userId}
    OR EXISTS (
      SELECT 1 FROM "project_members" pm
      WHERE pm."projectId" = a."projectId" AND pm."userId" = ${userId}
    )
    OR EXISTS (
      SELECT 1 FROM "file_shares" fs
      WHERE fs."fileId" = a.id AND fs."userId" = ${userId}
    )
  )`
}

// Picks the FTS config that produced the match so headline highlights line up
function headlineConfigSql(query: string): Prisma.Sql {
  return ftsHeadlineConfig(Prisma.sql`e.search_vector_english`, query)
}

export async function searchFiles(args: SearchArgs): Promise<{
  items: SearchHit[]
  totalCount: number
  hasMore: boolean
}> {
  const limit = clampLimit(args.limit)
  const filterClauses: Prisma.Sql[] = []
  if (args.agentSafe)
    filterClauses.push(Prisma.sql`NOT EXISTS (
    SELECT 1 FROM messages source_message JOIN conversations source_conversation
      ON source_conversation.id = source_message."conversationId"
    WHERE source_message.id = a."messageId" AND source_conversation.type = 'IMPORTED'
  )`)
  if (args.accountId) filterClauses.push(Prisma.sql`a."accountId" = ${args.accountId}`)
  if (args.projectId) filterClauses.push(Prisma.sql`a."projectId" = ${args.projectId}`)
  if (args.mimeType) filterClauses.push(Prisma.sql`a."mimeType" = ${args.mimeType}`)
  if (args.dateFrom) filterClauses.push(Prisma.sql`a."createdAt" >= ${args.dateFrom}`)
  if (args.dateTo) filterClauses.push(Prisma.sql`a."createdAt" <= ${args.dateTo}`)
  const where =
    filterClauses.length > 0 ? Prisma.sql`AND ${Prisma.join(filterClauses, ' AND ')}` : Prisma.sql``
  const access = bdAccessClause(args.userId, args.role)
  const vectors = [
    { english: Prisma.sql`e.search_vector_english`, simple: Prisma.sql`e.search_vector_simple` },
    {
      english: Prisma.sql`e.search_vector_body_english`,
      simple: Prisma.sql`e.search_vector_body_simple`,
    },
  ]

  type SearchRow = {
    attachmentId: string
    fileName: string
    mimeType: string
    accountId: string | null
    projectId: string | null
    snippet: string
    score: number
    status: string
    manifest: Record<string, unknown>
    totalCount: bigint
  }
  const headline = headlineConfigSql(args.query)

  const {
    items: sliced,
    totalCount,
    hasMore,
  } = await runFtsQuery<SearchRow>(
    Prisma.sql`
    SELECT
      e."attachmentId" AS "attachmentId",
      a."fileName"     AS "fileName",
      a."mimeType"     AS "mimeType",
      a."accountId"    AS "accountId",
      a."projectId"    AS "projectId",
      ${ftsHeadlineExpr(headline, Prisma.sql`coalesce(e."searchBody", '') || ' ' || coalesce(e."searchExcerpt", '')`, args.query)} AS snippet,
      ${ftsRankExpr(vectors, args.query)} AS score,
      e.status::text AS status,
      e.manifest AS manifest,
      COUNT(*) OVER()::bigint AS "totalCount"
    FROM attachment_extractions e
    JOIN attachments a ON a.id = e."attachmentId"
    WHERE
      a."deletedAt" IS NULL
      AND ${ftsMatchClause(vectors, args.query)}
      ${access}
      ${where}
    ORDER BY score DESC, e."extractedAt" DESC
    LIMIT ${limit + 1}
  `,
    limit,
  )

  return {
    items: sliced.map((r: SearchRow) => ({
      attachmentId: r.attachmentId,
      appUrl: agencyOsEntityUrl({ type: 'file', id: r.attachmentId }),
      fileName: r.fileName,
      mimeType: r.mimeType,
      accountId: r.accountId,
      projectId: r.projectId,
      snippet: r.snippet ?? '',
      score: Number(r.score),
      extractionStatus: r.status,
      manifestPreview: {
        figureCount: Array.isArray(r.manifest?.figures)
          ? (r.manifest.figures as unknown[]).length
          : 0,
        transcript: !!r.manifest?.transcript,
        main: !!r.manifest?.main,
      },
    })),
    totalCount,
    hasMore,
  }
}
