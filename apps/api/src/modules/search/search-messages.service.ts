import { Prisma } from '@prisma/client'
import { MCP_PROJECT_WORKSPACE_ROLES, hasRole, isBdEquivalent } from '@agencyos/types'
import { agentMessageBodySql } from '../import/import.agent-review-sql'
import {
  clampLimit,
  ftsHeadlineConfig,
  ftsHeadlineExpr,
  ftsMatchClause,
  ftsRankExpr,
  runFtsQuery,
} from '../../shared/lib/fts-query'

export interface SearchMessagesArgs {
  query: string
  userId: string
  role: string
  accountId?: string
  projectId?: string
  conversationId?: string
  dateFrom?: Date
  dateTo?: Date
  limit?: number
  agentSafe?: boolean
  conversationTypes?: Array<'IMPORTED' | 'PROJECT_CHAT' | 'CHANNEL' | 'DIRECT'>
}

export interface MessageHit {
  messageId: string
  conversationId: string
  conversationType: string
  conversationTitle: string | null
  accountId: string | null
  projectId: string | null
  sentAt: string
  senderName: string | null
  snippet: string
  score: number
}

function messageAccessClause(userId: string, role: string): Prisma.Sql {
  const conversationMember = Prisma.sql`EXISTS (
    SELECT 1 FROM conversation_members cm
    WHERE cm."conversationId" = c.id AND cm."userId" = ${userId}
  )`
  if (role === 'OWNER') {
    return Prisma.sql`AND (
      c.type IN ('IMPORTED', 'PROJECT_CHAT')
      OR (c.type = 'CHANNEL' AND ${conversationMember})
      OR (c.type = 'DIRECT' AND ${conversationMember})
    )`
  }
  if (role === 'BD_MANAGER') {
    return Prisma.sql`AND (
      (c.type IN ('IMPORTED', 'PROJECT_CHAT') AND c."accountId" IS NOT NULL)
      OR (c.type = 'CHANNEL' AND ${conversationMember})
      OR (c.type = 'DIRECT' AND ${conversationMember})
    )`
  }
  const projectMember = Prisma.sql`EXISTS (
    SELECT 1 FROM projects p
    WHERE p.id = c."projectId" AND (
      p."createdById" = ${userId}
      OR EXISTS (
        SELECT 1 FROM project_members pm
        WHERE pm."projectId" = p.id AND pm."userId" = ${userId}
      )
      OR EXISTS (
        SELECT 1 FROM account_assignments aa
        WHERE aa."accountId" = p."accountId" AND aa."userId" = ${userId}
      )
    )
  )`
  if (isBdEquivalent(role)) {
    return Prisma.sql`AND (
      (c.type = 'IMPORTED' AND c."accountId" IS NOT NULL AND EXISTS (
        SELECT 1 FROM accounts a
        WHERE a.id = c."accountId"
          AND (a."createdById" = ${userId} OR EXISTS (
            SELECT 1 FROM account_assignments aa
            WHERE aa."accountId" = a.id AND aa."userId" = ${userId}
          ))
      ))
      OR (c.type = 'PROJECT_CHAT' AND ${projectMember})
      OR (c.type = 'CHANNEL' AND ${conversationMember})
      OR (c.type = 'DIRECT' AND ${conversationMember})
    )`
  }
  if (role === 'HR') {
    return Prisma.sql`AND (
      (c.type = 'CHANNEL' AND ${conversationMember})
      OR (c.type = 'DIRECT' AND ${conversationMember})
    )`
  }
  if (hasRole(role, MCP_PROJECT_WORKSPACE_ROLES)) {
    const memberProjectChat = Prisma.sql`EXISTS (
      SELECT 1 FROM projects p
      JOIN project_members pm ON pm."projectId" = p.id AND pm."userId" = ${userId}
      WHERE p.id = c."projectId" AND p."deletedAt" IS NULL
    )`
    return Prisma.sql`AND (
      (c.type = 'PROJECT_CHAT' AND ${memberProjectChat})
      OR (c.type = 'CHANNEL' AND ${conversationMember})
      OR (c.type = 'DIRECT' AND ${conversationMember})
    )`
  }
  return Prisma.sql`AND FALSE`
}

export async function searchMessages(args: SearchMessagesArgs): Promise<{
  items: MessageHit[]
  totalCount: number
  hasMore: boolean
}> {
  const limit = clampLimit(args.limit)
  const filters: Prisma.Sql[] = []
  if (args.accountId) filters.push(Prisma.sql`m."accountId" = ${args.accountId}`)
  if (args.projectId) filters.push(Prisma.sql`m."projectId" = ${args.projectId}`)
  if (args.conversationId) filters.push(Prisma.sql`m."conversationId" = ${args.conversationId}`)
  if (args.dateFrom) filters.push(Prisma.sql`m."sentAt" >= ${args.dateFrom}`)
  if (args.dateTo) filters.push(Prisma.sql`m."sentAt" <= ${args.dateTo}`)
  if (args.conversationTypes) {
    filters.push(Prisma.sql`c.type::text IN (${Prisma.join(args.conversationTypes)})`)
  }
  const where = filters.length > 0 ? Prisma.sql`AND ${Prisma.join(filters, ' AND ')}` : Prisma.sql``
  const access = messageAccessClause(args.userId, args.role)
  const body = args.agentSafe ? Prisma.sql`safe.body` : Prisma.sql`m.content`
  const vectors = [
    {
      english: args.agentSafe
        ? Prisma.sql`to_tsvector('english', coalesce(safe.body, ''))`
        : Prisma.sql`m.search_vector_english`,
      simple: args.agentSafe
        ? Prisma.sql`to_tsvector('simple', coalesce(safe.body, ''))`
        : Prisma.sql`m.search_vector_simple`,
    },
  ]

  type Row = {
    messageId: string
    conversationId: string
    conversationType: string
    conversationTitle: string | null
    accountId: string | null
    projectId: string | null
    sentAt: Date
    senderName: string | null
    snippet: string
    score: number
    totalCount: bigint
  }

  const headline = ftsHeadlineConfig(vectors[0].english, args.query)

  const {
    items: sliced,
    totalCount,
    hasMore,
  } = await runFtsQuery<Row>(
    Prisma.sql`
    SELECT
      m.id              AS "messageId",
      m."conversationId" AS "conversationId",
      c.type::text       AS "conversationType",
      c.title            AS "conversationTitle",
      m."accountId"      AS "accountId",
      m."projectId"      AS "projectId",
      m."sentAt"         AS "sentAt",
      COALESCE(
        u."firstName" || ' ' || u."lastName",
        ac.name,
        m."externalSenderName"
      ) AS "senderName",
      ${ftsHeadlineExpr(headline, body, args.query)} AS snippet,
      ${ftsRankExpr(vectors, args.query)} AS score,
      COUNT(*) OVER()::bigint AS "totalCount"
    FROM messages m
    JOIN conversations c ON c.id = m."conversationId" AND c."deletedAt" IS NULL
    ${args.agentSafe ? Prisma.sql`CROSS JOIN LATERAL (SELECT ${agentMessageBodySql()} AS body) safe` : Prisma.sql``}
    LEFT JOIN users u            ON u.id  = m."senderId"
    LEFT JOIN account_contacts ac ON ac.id = m."accountContactId"
    WHERE
      m."deletedAt" IS NULL
      AND ${ftsMatchClause(vectors, args.query)}
      ${access}
      ${where}
    ORDER BY score DESC, m."sentAt" DESC
    LIMIT ${limit + 1}
  `,
    limit,
  )

  return {
    items: sliced.map((r) => ({
      messageId: r.messageId,
      conversationId: r.conversationId,
      conversationType: r.conversationType,
      conversationTitle: r.conversationTitle,
      accountId: r.accountId,
      projectId: r.projectId,
      sentAt: r.sentAt.toISOString(),
      senderName: r.senderName,
      snippet: r.snippet ?? '',
      score: Number(r.score),
    })),
    totalCount,
    hasMore,
  }
}
