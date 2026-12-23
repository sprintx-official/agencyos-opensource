import type { Prisma } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { USER_PUBLIC_SELECT } from '../../shared/lib/prisma-selects'
import { hydrateOpportunityComments } from './opportunity-comment-content'

export type OpportunityTimelineFilter = 'all' | 'comments' | 'history'

interface OpportunityTimelineCursor {
  occurredAt: string
  kind: 'comment' | 'history'
  id: string
}

interface ListOpportunityTimelineInput {
  filter: OpportunityTimelineFilter
  limit: number
  cursor?: string
  viewerId?: string
  viewerRole?: string
}

const COMMENT_INCLUDE = {
  author: { select: USER_PUBLIC_SELECT },
  reactions: {
    include: { user: { select: USER_PUBLIC_SELECT } },
    orderBy: [{ createdAt: 'asc' as const }, { id: 'asc' as const }],
  },
}

const HISTORY_INCLUDE = { user: { select: USER_PUBLIC_SELECT } }

type TimelineComment = Prisma.OpportunityCommentGetPayload<{ include: typeof COMMENT_INCLUDE }>
type TimelineHistory = Prisma.ActivityLogGetPayload<{ include: typeof HISTORY_INCLUDE }>

export async function listOpportunityTimeline(
  opportunityId: string,
  input: ListOpportunityTimelineInput,
) {
  const cursor = input.cursor ? decodeCursor(input.cursor) : null
  const occurredAt = cursor ? new Date(cursor.occurredAt) : null
  const take = input.limit + 1
  const [comments, history]: [TimelineComment[], TimelineHistory[]] = await Promise.all([
    input.filter === 'history'
      ? Promise.resolve([])
      : prisma.opportunityComment.findMany({
          where: {
            opportunityId,
            deletedAt: null,
            ...(cursor && occurredAt
              ? {
                  OR: [
                    { createdAt: { lt: occurredAt } },
                    ...(cursor.kind === 'history'
                      ? [{ createdAt: occurredAt }]
                      : [{ createdAt: occurredAt, id: { lt: cursor.id } }]),
                  ],
                }
              : {}),
          },
          include: COMMENT_INCLUDE,
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          take,
        }),
    input.filter === 'comments'
      ? Promise.resolve([])
      : prisma.activityLog.findMany({
          where: {
            entityType: 'OPPORTUNITY',
            entityId: opportunityId,
            ...(cursor && occurredAt
              ? {
                  OR: [
                    { createdAt: { lt: occurredAt } },
                    ...(cursor.kind === 'history'
                      ? [{ createdAt: occurredAt, id: { lt: cursor.id } }]
                      : []),
                  ],
                }
              : {}),
          },
          include: HISTORY_INCLUDE,
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          take,
        }),
  ])
  const hydratedComments = await hydrateOpportunityComments(
    input.viewerId ?? '',
    input.viewerRole ?? '',
    comments,
  )
  const candidates = [
    ...hydratedComments.map((comment) => ({
      id: `comment:${comment.id}`,
      sourceId: comment.id,
      kind: 'comment' as const,
      occurredAt: comment.createdAt.toISOString(),
      comment,
    })),
    ...history.map((entry) => ({
      id: `history:${entry.id}`,
      sourceId: entry.id,
      kind: 'history' as const,
      occurredAt: entry.createdAt.toISOString(),
      history: entry,
    })),
  ].sort(compareNewestFirst)

  const hasMore = candidates.length > input.limit
  const events = candidates.slice(0, input.limit)
  const last = events.at(-1)
  return {
    events,
    nextCursor:
      hasMore && last
        ? encodeCursor({ occurredAt: last.occurredAt, kind: last.kind, id: last.sourceId })
        : null,
  }
}

function compareNewestFirst(
  left: { occurredAt: string; kind: 'comment' | 'history'; sourceId: string },
  right: { occurredAt: string; kind: 'comment' | 'history'; sourceId: string },
) {
  if (left.occurredAt !== right.occurredAt) return left.occurredAt > right.occurredAt ? -1 : 1
  if (left.kind !== right.kind) return left.kind === 'history' ? -1 : 1
  if (left.sourceId === right.sourceId) return 0
  return left.sourceId > right.sourceId ? -1 : 1
}

function encodeCursor(cursor: OpportunityTimelineCursor) {
  return Buffer.from(JSON.stringify(cursor)).toString('base64url')
}

function decodeCursor(value: string): OpportunityTimelineCursor {
  try {
    const parsed = JSON.parse(Buffer.from(value, 'base64url').toString('utf8')) as unknown
    if (!isCursor(parsed)) throw new Error('invalid')
    return parsed
  } catch {
    throw new Error('Invalid timeline cursor')
  }
}

function isCursor(value: unknown): value is OpportunityTimelineCursor {
  if (!value || typeof value !== 'object') return false
  const cursor = value as Partial<OpportunityTimelineCursor>
  return (
    typeof cursor.occurredAt === 'string' &&
    !Number.isNaN(new Date(cursor.occurredAt).getTime()) &&
    (cursor.kind === 'comment' || cursor.kind === 'history') &&
    typeof cursor.id === 'string' &&
    cursor.id.length > 0
  )
}
