import type { Server } from 'socket.io'
import type { ConversationType, EntityType, NotificationType, UserRole } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { logger } from '../../shared/lib/logger'
import { getUserPresence } from '../presence/presence'
import { sendToUser } from './push-sender'
import type { PushPayload } from './push-types'
import {
  MAX_PUSH_ATTEMPTS,
  NO_SUBSCRIPTIONS_PUSH_ERROR,
  PUSH_CLAIM_STALE_MS,
} from './notification-dispatcher'

const DEFAULT_PENDING_PUSH_LIMIT = 100
const DEFAULT_PENDING_PUSH_MIN_AGE_MS = 30 * 1000

export interface PendingNotificationPushOptions {
  limit?: number
  minAgeMs?: number
  now?: Date
}

export interface PendingNotificationPushResult {
  selected: number
  claimed: number
  sent: number
  failed: number
  noTargets: number
}

type PendingNotificationPushRow = {
  id: string
  userId: string
  type: NotificationType
  title: string
  body: string
  entityType: EntityType | null
  entityId: string | null
  messageId: string | null
  parentMessageId: string | null
  conversationId: string | null
  projectId: string | null
  user: { role: UserRole }
  conversation: { type: ConversationType; projectId: string | null } | null
}

export async function processPendingNotificationPushes(
  io: Server,
  options: PendingNotificationPushOptions = {},
): Promise<PendingNotificationPushResult> {
  const now = options.now ?? new Date()
  const limit = Math.max(1, options.limit ?? DEFAULT_PENDING_PUSH_LIMIT)
  const minAgeMs = Math.max(0, options.minAgeMs ?? DEFAULT_PENDING_PUSH_MIN_AGE_MS)
  const staleBefore = new Date(now.getTime() - PUSH_CLAIM_STALE_MS)
  const readyBefore = new Date(now.getTime() - minAgeMs)
  const result: PendingNotificationPushResult = {
    selected: 0,
    claimed: 0,
    sent: 0,
    failed: 0,
    noTargets: 0,
  }

  const rows = (await prisma.notification.findMany({
    where: {
      pushSentAt: null,
      pushAttemptCount: { lt: MAX_PUSH_ATTEMPTS },
      createdAt: { lte: readyBefore },
      OR: [{ pushDeliveryStartedAt: null }, { pushDeliveryStartedAt: { lt: staleBefore } }],
    },
    select: {
      id: true,
      userId: true,
      type: true,
      title: true,
      body: true,
      entityType: true,
      entityId: true,
      messageId: true,
      parentMessageId: true,
      conversationId: true,
      projectId: true,
      user: { select: { role: true } },
      conversation: { select: { type: true, projectId: true } },
    },
    orderBy: { createdAt: 'asc' },
    take: limit,
  })) as PendingNotificationPushRow[]
  result.selected = rows.length
  if (rows.length === 0) return result

  const claim = await prisma.notification.updateMany({
    where: {
      id: { in: rows.map((row) => row.id) },
      pushSentAt: null,
      pushAttemptCount: { lt: MAX_PUSH_ATTEMPTS },
      OR: [{ pushDeliveryStartedAt: null }, { pushDeliveryStartedAt: { lt: staleBefore } }],
    },
    data: {
      pushDeliveryStartedAt: now,
      pushLastAttemptAt: now,
      pushAttemptCount: { increment: 1 },
      pushError: null,
    },
  })
  if (claim.count === 0) return result

  const claimedIds = new Set(
    (
      await prisma.notification.findMany({
        where: { id: { in: rows.map((row) => row.id) }, pushDeliveryStartedAt: now },
        select: { id: true },
      })
    ).map((row: { id: string }) => row.id),
  )
  const claimedRows = rows.filter((row) => claimedIds.has(row.id))
  result.claimed = claimedRows.length
  if (claimedRows.length === 0) return result

  await Promise.all(
    claimedRows.map(async (row) => {
      try {
        const presence = getUserPresence(io, row.userId)
        const pushResult = await sendToUser(row.userId, buildRetryPushPayload(row), {
          web: !presence.web,
        })
        if (pushResult.sent > 0) {
          await prisma.notification.update({
            where: { id: row.id },
            data: {
              pushSentAt: new Date(),
              pushDeliveryStartedAt: null,
              pushError: null,
            },
          })
          result.sent += 1
        } else {
          result.noTargets += 1
          const noSubscriptions = pushResult.subscriptions === 0
          await prisma.notification.update({
            where: { id: row.id },
            data: {
              pushDeliveryStartedAt: null,
              ...(noSubscriptions ? { pushSentAt: new Date() } : {}),
              pushError: noSubscriptions
                ? NO_SUBSCRIPTIONS_PUSH_ERROR
                : 'No push subscriptions accepted notification',
            },
          })
        }
      } catch (err) {
        result.failed += 1
        await prisma.notification
          .update({
            where: { id: row.id },
            data: {
              pushDeliveryStartedAt: null,
              pushError: err instanceof Error ? err.message : String(err),
            },
          })
          .catch(() => {})
        logger.error(
          { err, notificationId: row.id, userId: row.userId },
          'pending push retry failed',
        )
      }
    }),
  )

  return result
}

function buildRetryPushPayload(row: PendingNotificationPushRow): PushPayload {
  const projectId = row.projectId ?? row.conversation?.projectId ?? null
  const taskId = row.entityType === 'TASK' && row.entityId ? row.entityId.split(':')[0] : null
  return {
    type: row.type,
    title: row.title,
    body: row.body,
    tag: notificationPushTag(row),
    projectId,
    conversationId: row.conversationId ?? undefined,
    messageId: row.messageId ?? undefined,
    parentMessageId: row.parentMessageId ?? undefined,
    taskId: taskId ?? undefined,
    blockerId: row.entityType === 'BLOCKER' ? (row.entityId ?? undefined) : undefined,
    deliverableId: row.entityType === 'DELIVERABLE' ? (row.entityId ?? undefined) : undefined,
    meetingId: row.entityType === 'MEETING' ? (row.entityId ?? undefined) : undefined,
    opportunityId: row.entityType === 'OPPORTUNITY' ? (row.entityId ?? undefined) : undefined,
  }
}

function notificationPushTag(row: PendingNotificationPushRow): string {
  if (row.type === 'MENTION' && row.messageId) return `mention:${row.messageId}`
  if (row.type === 'THREAD_REPLY' && row.parentMessageId) return `thread:${row.parentMessageId}`
  if (row.type === 'MESSAGE' && row.conversationId) return `dm:${row.conversationId}`
  return `${row.type.toLowerCase()}:${row.entityId ?? row.messageId ?? row.id}`
}
