import type { ModuleKey } from '@agencyos/types'
import { mayUse } from '../../shared/access/access-state'
import type { Server } from 'socket.io'
import type { ConversationType, EntityType, NotificationType, UserRole } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { logger } from '../../shared/lib/logger'
import { getUserPresence } from '../presence/presence'
import { sendToUser } from './push-sender'

const CLIENT_VISIBLE_TYPES: NotificationType[] = [
  'TASK_COMMENT_MENTION',
  'TASK_ASSIGNED',
  'TASK_DUE',
  'BLOCKER_ASSIGNED',
  'BLOCKER_DUE',
  'BLOCKER_MENTIONED',
  'PROJECT_UPDATE',
  'DOC_ACCESS_REQUEST',
]

interface DispatchPayload {
  title: string
  body: string
  tag: string
  projectId: string | null
  conversationId?: string
  conversationType?: ConversationType
  messageId?: string
  huddleId?: string
  seq?: number
  parentMessageId?: string
  taskId?: string
  blockerId?: string
  deliverableId?: string
  meetingId?: string
  opportunityId?: string
}

type DispatchDedup = { entityType: EntityType; entityId: string }

type PersistedNotificationDelivery = {
  id: string
  socketEmittedAt: Date | null
  pushSentAt: Date | null
}

const DELIVERY_SELECT = {
  id: true,
  socketEmittedAt: true,
  pushSentAt: true,
} as const

export const PUSH_CLAIM_STALE_MS = 5 * 60 * 1000
export const MAX_PUSH_ATTEMPTS = 5
export const NO_SUBSCRIPTIONS_PUSH_ERROR = 'No push subscriptions'

export type DispatchInput = {
  recipientIds: string[]
  type: NotificationType
  payload: DispatchPayload
  recipientRoles?: Map<string, UserRole>
} & ({ persist: false } | { persist: true; dedup?: DispatchDedup })

export async function loadRecipientRoles(recipientIds: string[]): Promise<Map<string, UserRole>> {
  const users = await prisma.user.findMany({
    where: { id: { in: recipientIds } },
    select: { id: true, role: true },
  })
  return new Map<string, UserRole>(users.map((u: { id: string; role: UserRole }) => [u.id, u.role]))
}

/** The module a notification leads into, so a custom role without it hears nothing about it. */
function payloadModule(payload: DispatchPayload): ModuleKey | undefined {
  if (payload.taskId) return 'tasks'
  if (payload.blockerId) return 'blockers'
  if (payload.meetingId) return 'meetings'
  if (payload.opportunityId) return 'opportunities'
  if (payload.conversationId) return 'conversations'
  if (payload.deliverableId) return 'projects'
  return undefined
}

export async function dispatch(io: Server, input: DispatchInput): Promise<void> {
  const { recipientIds, type, persist, payload } = input
  const dedup = 'dedup' in input ? input.dedup : undefined

  const recipientRoleById = input.recipientRoles ?? (await loadRecipientRoles(recipientIds))

  const missing = recipientIds.filter((id) => !recipientRoleById.has(id))
  if (missing.length) {
    logger.warn({ missing, type }, 'notification dispatch: recipients not found')
  }

  const filteredRecipientIds = recipientIds.filter((id) => {
    const role = recipientRoleById.get(id)
    if (!role) return false
    if (role === 'CLIENT') return CLIENT_VISIBLE_TYPES.includes(type)
    const module = payloadModule(payload)
    return !module || mayUse(id, [module])
  })

  await Promise.all(
    filteredRecipientIds.map(async (userId) => {
      let persistedNotification: PersistedNotificationDelivery | null = null
      if (persist) {
        try {
          const data = {
            userId,
            type,
            title: payload.title,
            body: payload.body,
            messageId: payload.messageId ?? null,
            parentMessageId: payload.parentMessageId ?? null,
            conversationId: payload.conversationId ?? null,
            projectId: payload.projectId ?? null,
          }
          if (dedup) {
            const existing = await prisma.notification.findUnique({
              where: {
                userId_type_entityType_entityId: {
                  userId,
                  type,
                  entityType: dedup.entityType,
                  entityId: dedup.entityId,
                },
              },
              select: DELIVERY_SELECT,
            })
            if (existing) {
              persistedNotification = existing
            } else {
              persistedNotification = await prisma.notification.create({
                data: {
                  ...data,
                  entityType: dedup.entityType,
                  entityId: dedup.entityId,
                },
                select: DELIVERY_SELECT,
              })
            }
          } else {
            persistedNotification = await prisma.notification.create({
              data,
              select: DELIVERY_SELECT,
            })
          }
        } catch (err) {
          logger.error({ err, op: 'db_write', userId, type }, 'dispatch: db write failed')
          return
        }
      }

      if (!persistedNotification || !persistedNotification.socketEmittedAt) {
        try {
          io.to(`user:${userId}`).emit('notification:new', { type, ...payload })
          if (persistedNotification) {
            await prisma.notification.update({
              where: { id: persistedNotification.id },
              data: { socketEmittedAt: new Date() },
            })
          }
        } catch (err) {
          logger.error({ err, op: 'socket_emit', userId, type }, 'dispatch: socket emit failed')
        }
      }

      if (persistedNotification?.pushSentAt) return

      if (persistedNotification) {
        const now = new Date()
        const staleBefore = new Date(now.getTime() - PUSH_CLAIM_STALE_MS)
        const claim = await prisma.notification.updateMany({
          where: {
            id: persistedNotification.id,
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
        if (claim.count === 0) return
      }

      try {
        const presence = getUserPresence(io, userId)
        const pushResult = await sendToUser(
          userId,
          {
            type,
            title: payload.title,
            body: payload.body,
            tag: payload.tag,
            projectId: payload.projectId,
            conversationId: payload.conversationId,
            messageId: payload.messageId,
            huddleId: payload.huddleId,
            seq: payload.seq,
            parentMessageId: payload.parentMessageId,
            taskId: payload.taskId,
            blockerId: payload.blockerId,
            deliverableId: payload.deliverableId,
            meetingId: payload.meetingId,
            opportunityId: payload.opportunityId,
          },
          { web: !presence.web },
        )
        if (persistedNotification) {
          if (pushResult.sent > 0) {
            await prisma.notification.update({
              where: { id: persistedNotification.id },
              data: {
                pushSentAt: new Date(),
                pushDeliveryStartedAt: null,
                pushError: null,
              },
            })
          } else {
            const noSubscriptions = pushResult.subscriptions === 0
            await prisma.notification.update({
              where: { id: persistedNotification.id },
              data: {
                pushDeliveryStartedAt: null,
                ...(noSubscriptions ? { pushSentAt: new Date() } : {}),
                pushError: noSubscriptions
                  ? NO_SUBSCRIPTIONS_PUSH_ERROR
                  : 'No push subscriptions accepted notification',
              },
            })
          }
        }
      } catch (err) {
        if (persistedNotification) {
          await prisma.notification
            .update({
              where: { id: persistedNotification.id },
              data: {
                pushDeliveryStartedAt: null,
                pushError: err instanceof Error ? err.message : String(err),
              },
            })
            .catch(() => {})
        }
        logger.error({ err, op: 'push_send', userId, type }, 'dispatch: push send failed')
      }
    }),
  )
}
