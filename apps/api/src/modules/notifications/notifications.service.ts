import type { Prisma } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { signAllAvatars } from '../../shared/lib/avatar'
import { forbidden, notFound } from '../../shared/lib/http-error'
import { checkConversationAccess } from '../../shared/lib/conversation-access'
import { decodeNotificationCursor, encodeNotificationCursor } from './notification-cursor'
import { readNotificationCutoff } from './notification-retention'
import type { NotificationListQuery } from './notifications-list.schema'

const notificationInclude = {
  message: {
    select: {
      id: true,
      content: true,
      sender: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } },
    },
  },
  conversation: {
    select: {
      id: true,
      type: true,
      projectId: true,
      project: { select: { id: true, name: true } },
    },
  },
} as const

export async function listNotifications(
  userId: string,
  query: NotificationListQuery,
  now = new Date(),
) {
  const cursor = query.cursor ? decodeNotificationCursor(query.cursor) : null
  const where: Prisma.NotificationWhereInput = {
    userId,
    isRead: query.section === 'earlier',
    type: query.type ?? { not: 'MESSAGE' },
  }
  if (query.section === 'earlier') {
    where.createdAt = { gte: readNotificationCutoff(now) }
  }
  if (cursor) {
    where.OR = [
      { createdAt: { lt: cursor.createdAt } },
      { createdAt: cursor.createdAt, id: { lt: cursor.id } },
    ]
  }

  const [rows, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where,
      include: notificationInclude,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: query.limit + 1,
    }),
    prisma.notification.count({
      where: { userId, isRead: false, type: { not: 'MESSAGE' } },
    }),
  ])
  const visibleRows = rows.slice(0, query.limit)
  const boundary = visibleRows.at(-1)
  const nextCursor =
    rows.length > query.limit && boundary ? encodeNotificationCursor(boundary) : null

  return {
    data: await signAllAvatars(visibleRows),
    nextCursor,
    unreadCount,
  }
}

export async function markAllRead(userId: string): Promise<void> {
  await prisma.notification.updateMany({
    where: { userId, isRead: false },
    data: { isRead: true },
  })
}

export async function markRead(userId: string, notificationId: string): Promise<void> {
  const { count } = await prisma.notification.updateMany({
    where: { id: notificationId, userId },
    data: { isRead: true },
  })
  if (count === 0) throw notFound('Notification not found')
}

export async function markConversationRead(
  userId: string,
  role: string,
  conversationId: string,
  throughSeq?: number,
): Promise<void> {
  const access = await checkConversationAccess(userId, role, conversationId, 'read')
  if (!access.ok) {
    throw access.reason === 'not-found' ? notFound('Conversation not found') : forbidden()
  }
  if (throughSeq !== undefined) {
    await markConversationReadThrough(userId, conversationId, BigInt(throughSeq))
    return
  }

  await prisma.$transaction([
    prisma.conversationRead.upsert({
      where: { userId_conversationId: { userId, conversationId } },
      create: { userId, conversationId, lastReadAt: new Date() },
      update: { lastReadAt: new Date() },
    }),
    prisma.notification.updateMany({
      where: { userId, conversationId, isRead: false },
      data: { isRead: true },
    }),
  ])
}

async function markConversationReadThrough(
  userId: string,
  conversationId: string,
  throughSeq: bigint,
): Promise<void> {
  const target = await prisma.message.findFirst({
    where: { conversationId, serverSeq: { lte: throughSeq } },
    orderBy: { serverSeq: 'desc' },
    select: { createdAt: true },
  })
  const notifications = prisma.notification.updateMany({
    where: {
      userId,
      conversationId,
      isRead: false,
      OR: [{ messageId: null }, { message: { serverSeq: { lte: throughSeq } } }],
    },
    data: { isRead: true },
  })
  if (!target) {
    await prisma.$transaction([notifications])
    return
  }
  const [member, conversation] = await Promise.all([
    prisma.conversationMember.findUnique({
      where: { conversationId_userId: { conversationId, userId } },
      select: { addedAt: true },
    }),
    prisma.conversation.findUnique({ where: { id: conversationId }, select: { createdAt: true } }),
  ])
  const since: Date | undefined = member?.addedAt ?? conversation?.createdAt
  const firstReadAt = since && since > target.createdAt ? since : target.createdAt
  await prisma.$transaction([
    prisma.conversationRead.upsert({
      where: { userId_conversationId: { userId, conversationId } },
      create: { userId, conversationId, lastReadAt: firstReadAt },
      update: {},
    }),
    prisma.conversationRead.updateMany({
      where: { userId, conversationId, lastReadAt: { lt: target.createdAt } },
      data: { lastReadAt: target.createdAt },
    }),
    notifications,
  ])
}
