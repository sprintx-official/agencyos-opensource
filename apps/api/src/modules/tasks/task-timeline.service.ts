import { prisma } from '../../shared/lib/prisma'
import { USER_PUBLIC_SELECT } from '../../shared/lib/prisma-selects'
import type { Prisma } from '@prisma/client'
import { hydrateTaskComments } from './task-comment-content'
import {
  decodeTimelineCursor,
  encodeTimelineCursor,
  type TimelineCursor,
} from '../../shared/lib/timeline-cursor'

export type TaskTimelineFilter = 'all' | 'comments' | 'history'

interface ListTaskTimelineInput {
  filter: TaskTimelineFilter
  limit: number
  cursor?: string
  viewerId?: string
  viewerRole?: string
}

const TASK_COMMENT_INCLUDE = {
  author: { select: USER_PUBLIC_SELECT },
  reactions: {
    include: { user: { select: USER_PUBLIC_SELECT } },
    orderBy: [{ createdAt: 'asc' as const }, { id: 'asc' as const }],
  },
}

const TASK_HISTORY_INCLUDE = { user: { select: USER_PUBLIC_SELECT } }

type TimelineComment = Prisma.TaskCommentGetPayload<{ include: typeof TASK_COMMENT_INCLUDE }>
type TimelineHistory = Prisma.ActivityLogGetPayload<{ include: typeof TASK_HISTORY_INCLUDE }>

export async function listTaskTimeline(taskId: string, input: ListTaskTimelineInput) {
  const cursor = input.cursor ? decodeTimelineCursor(input.cursor) : null
  const occurredAt = cursor ? new Date(cursor.occurredAt) : null
  const take = input.limit + 1
  const [comments, history, taskCreation, loggedCreation]: [
    TimelineComment[],
    TimelineHistory[],
    Awaited<ReturnType<typeof findTaskCreation>>,
    { id: string } | null,
  ] = await Promise.all([
    input.filter === 'history'
      ? Promise.resolve([])
      : prisma.taskComment.findMany({
          where: {
            taskId,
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
          include: TASK_COMMENT_INCLUDE,
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          take,
        }),
    input.filter === 'comments'
      ? Promise.resolve([])
      : prisma.activityLog.findMany({
          where: {
            entityType: 'TASK',
            entityId: taskId,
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
          include: TASK_HISTORY_INCLUDE,
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          take,
        }),
    input.filter === 'comments' ? Promise.resolve(null) : findTaskCreation(taskId),
    input.filter === 'comments'
      ? Promise.resolve(null)
      : prisma.activityLog.findFirst({
          where: {
            entityType: 'TASK',
            entityId: taskId,
            action: 'CREATED',
            description: { startsWith: 'Created task "' },
          },
          select: { id: true },
        }),
  ])

  const derivedCreation =
    !loggedCreation &&
    taskCreation?.assignedBy &&
    beforeCursor(taskCreation.createdAt, cursor, `task-created:${taskId}`)
      ? {
          id: `task-created:${taskId}`,
          entityType: 'TASK' as const,
          entityId: taskId,
          userId: taskCreation.assignedById,
          action: 'CREATED' as const,
          description: 'created this task',
          metadata: { derived: true },
          createdAt: taskCreation.createdAt,
          user: taskCreation.assignedBy,
        }
      : null
  const timelineHistory = derivedCreation ? [...history, derivedCreation] : history
  const hydratedComments = await hydrateTaskComments(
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
    ...timelineHistory.map((entry) => ({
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
        ? encodeTimelineCursor({ occurredAt: last.occurredAt, kind: last.kind, id: last.sourceId })
        : null,
  }
}

function findTaskCreation(taskId: string) {
  return prisma.task.findUnique({
    where: { id: taskId },
    select: {
      assignedById: true,
      createdAt: true,
      assignedBy: { select: USER_PUBLIC_SELECT },
    },
  })
}

function beforeCursor(createdAt: Date, cursor: TimelineCursor | null, sourceId: string) {
  if (!cursor) return true
  const cursorTime = new Date(cursor.occurredAt).getTime()
  const createdTime = createdAt.getTime()
  if (createdTime !== cursorTime) return createdTime < cursorTime
  return cursor.kind === 'history' && sourceId < cursor.id
}

function compareNewestFirst(
  left: { occurredAt: string; kind: 'comment' | 'history'; sourceId: string },
  right: { occurredAt: string; kind: 'comment' | 'history'; sourceId: string },
) {
  if (left.occurredAt !== right.occurredAt) {
    return left.occurredAt > right.occurredAt ? -1 : 1
  }
  if (left.kind !== right.kind) return left.kind === 'history' ? -1 : 1
  if (left.sourceId === right.sourceId) return 0
  return left.sourceId > right.sourceId ? -1 : 1
}
