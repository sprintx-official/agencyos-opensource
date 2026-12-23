import type { Server } from 'socket.io'
import type { UserRole } from '@prisma/client'
import { prisma } from '../lib/prisma'
import { logger } from '../lib/logger'
import { dispatch, loadRecipientRoles } from '../../modules/notifications/notification-dispatcher'
import { dispatchBlockerMentions } from '../../modules/blockers/blockers.chat-mentions'
import { checkConversationAccess, type ConversationLite } from '../lib/conversation-access'

interface MessageLite {
  id: string
  serverSeq?: bigint | number | null
  conversationId: string
  parentMessageId: string | null
  projectId: string | null
  metadata?: unknown
}

function blockerRefIds(metadata: unknown): string[] {
  const refs = (metadata as { references?: unknown } | null)?.references
  if (!Array.isArray(refs)) return []
  return refs
    .filter(
      (r): r is { type: 'blocker'; id: string } =>
        !!r &&
        typeof r === 'object' &&
        (r as { type?: unknown }).type === 'blocker' &&
        typeof (r as { id?: unknown }).id === 'string',
    )
    .map((r) => r.id)
}

function notifyReferencedBlockers(
  io: Server,
  message: MessageLite,
  conversationId: string,
  senderId: string,
): void {
  const ids = blockerRefIds(message.metadata)
  if (ids.length > 0) void dispatchBlockerMentions(io, senderId, ids, conversationId, message.id)
}

async function senderDisplayName(senderId: string): Promise<string> {
  const sender = await prisma.user.findUnique({
    where: { id: senderId },
    select: { firstName: true, lastName: true },
  })
  return [sender?.firstName, sender?.lastName].filter(Boolean).join(' ').trim() || 'Someone'
}

export async function dispatchForMessage(params: {
  io: Server
  conversation: ConversationLite
  message: MessageLite
  mentionsNorm: { userIds: string[]; everyone: boolean; here: boolean }
  senderId: string
  content: string
  recipientRoles?: Map<string, UserRole>
}): Promise<void> {
  const { io, conversation, message, mentionsNorm, senderId, content, recipientRoles } = params
  const preview = content.substring(0, 200) || 'sent a message'

  notifyReferencedBlockers(io, message, conversation.id, senderId)

  try {
    if (conversation.type === 'DIRECT') {
      const members = await prisma.conversationMember.findMany({
        where: { conversationId: conversation.id, userId: { not: senderId } },
        select: { userId: true },
      })
      const recipientIds = members.map((m: { userId: string }) => m.userId)
      if (recipientIds.length === 0) return
      const senderName = await senderDisplayName(senderId)
      await dispatch(io, {
        recipientIds,
        type: 'MESSAGE',
        persist: true,
        dedup: { entityType: 'MESSAGE', entityId: message.id },
        recipientRoles,
        payload: {
          title: senderName,
          body: preview,
          tag: `dm:${conversation.id}`,
          projectId: null,
          conversationId: conversation.id,
          conversationType: conversation.type,
          messageId: message.id,
          seq: message.serverSeq == null ? undefined : Number(message.serverSeq),
        },
      })
      return
    }

    if (conversation.type === 'PROJECT_CHAT' && conversation.projectId) {
      const members = await prisma.projectMember.findMany({
        where: { projectId: conversation.projectId },
        select: { userId: true },
      })
      const mentionSet = new Set(mentionsNorm.userIds)
      const recipientIds = members
        .map((m: { userId: string }) => m.userId)
        .filter((id: string) => id !== senderId && !mentionSet.has(id))
      if (recipientIds.length === 0) return
      const project = await prisma.project.findUnique({
        where: { id: conversation.projectId },
        select: { name: true },
      })
      const senderName = await senderDisplayName(senderId)
      await dispatch(io, {
        recipientIds,
        type: 'MESSAGE',
        persist: true,
        dedup: { entityType: 'MESSAGE', entityId: message.id },
        recipientRoles,
        payload: {
          title: `${senderName} in ${project?.name ?? 'Project'}`,
          body: preview,
          tag: `conv:${conversation.id}`,
          projectId: conversation.projectId,
          conversationId: conversation.id,
          conversationType: conversation.type,
          messageId: message.id,
          seq: message.serverSeq == null ? undefined : Number(message.serverSeq),
        },
      })
      return
    }

    if (conversation.type === 'CHANNEL') {
      const members = await prisma.conversationMember.findMany({
        where: { conversationId: conversation.id },
        select: { userId: true },
      })
      const mentionSet = new Set(mentionsNorm.userIds)
      const recipientIds = members
        .map((m: { userId: string }) => m.userId)
        .filter((id: string) => id !== senderId && !mentionSet.has(id))
      if (recipientIds.length === 0) return
      const channel = await prisma.conversation.findUnique({
        where: { id: conversation.id },
        select: { title: true },
      })
      const senderName = await senderDisplayName(senderId)
      await dispatch(io, {
        recipientIds,
        type: 'MESSAGE',
        persist: true,
        dedup: { entityType: 'MESSAGE', entityId: message.id },
        recipientRoles,
        payload: {
          title: `${senderName} in ${channel?.title ?? 'Channel'}`,
          body: preview,
          tag: `conv:${conversation.id}`,
          projectId: null,
          conversationId: conversation.id,
          conversationType: conversation.type,
          messageId: message.id,
          seq: message.serverSeq == null ? undefined : Number(message.serverSeq),
        },
      })
      return
    }
  } catch (err) {
    logger.error({ err, conversationId: conversation.id }, 'dispatchForMessage failed')
  }
}

export async function dispatchForThreadReply(params: {
  io: Server
  conversation: ConversationLite
  parentMessageId: string
  message: MessageLite
  senderId: string
  content: string
  recipientRoles?: Map<string, UserRole>
}): Promise<void> {
  const { io, conversation, parentMessageId, message, senderId, content, recipientRoles } = params

  notifyReferencedBlockers(io, message, conversation.id, senderId)

  try {
    const threadParticipants = await prisma.message.findMany({
      where: {
        OR: [{ id: parentMessageId }, { parentMessageId }],
        senderId: { not: senderId },
      },
      select: { senderId: true },
      distinct: ['senderId'],
    })

    const recipientSet = new Set<string>(
      threadParticipants
        .map((p: { senderId: string | null }) => p.senderId)
        .filter((id: string | null): id is string => Boolean(id) && id !== senderId),
    )

    // In a DM, the other person should be notified of thread activity even
    // before they've replied in the thread.
    if (conversation.type === 'DIRECT') {
      const members = await prisma.conversationMember.findMany({
        where: { conversationId: conversation.id, userId: { not: senderId } },
        select: { userId: true },
      })
      for (const m of members as { userId: string }[]) recipientSet.add(m.userId)
    }

    const candidateRecipientIds = [...recipientSet]

    if (candidateRecipientIds.length === 0) return

    const resolvedRoles = new Map(recipientRoles)
    const missingRoleIds = candidateRecipientIds.filter((id) => !resolvedRoles.has(id))
    if (missingRoleIds.length > 0) {
      const missingRoles = await loadRecipientRoles(missingRoleIds)
      for (const [userId, role] of missingRoles) resolvedRoles.set(userId, role)
    }

    const accessResults = await Promise.all(
      candidateRecipientIds.map(async (userId) => {
        const role = resolvedRoles.get(userId)
        if (!role) return false
        const access = await checkConversationAccess(userId, role, conversation.id, 'read')
        return access.ok
      }),
    )
    const recipientIds = candidateRecipientIds.filter((_, index) => accessResults[index])

    if (recipientIds.length === 0) return
    const accessibleRecipientRoles = new Map(
      recipientIds.flatMap((userId) => {
        const role = resolvedRoles.get(userId)
        return role ? [[userId, role] as const] : []
      }),
    )

    await dispatch(io, {
      recipientIds,
      type: 'THREAD_REPLY',
      persist: true,
      recipientRoles: accessibleRecipientRoles,
      payload: {
        title: 'New reply in thread',
        body: content.substring(0, 200),
        tag: `thread:${parentMessageId}`,
        projectId: conversation.projectId,
        conversationId: conversation.id,
        conversationType: conversation.type,
        messageId: message.id,
        seq: message.serverSeq == null ? undefined : Number(message.serverSeq),
        parentMessageId,
      },
    })
  } catch (err) {
    logger.error({ err }, 'dispatchForThreadReply failed')
  }
}

export async function dispatchForMentions(params: {
  io: Server
  conversation: ConversationLite
  message: MessageLite
  mentionRecipientIds: string[]
  mentionsNorm: { everyone: boolean; here: boolean }
  content: string
  recipientRoles?: Map<string, UserRole>
}): Promise<void> {
  const { io, conversation, message, mentionRecipientIds, mentionsNorm, content, recipientRoles } =
    params
  if (mentionRecipientIds.length === 0) return
  try {
    await dispatch(io, {
      recipientIds: mentionRecipientIds,
      type: 'MENTION',
      persist: true,
      recipientRoles,
      payload: {
        title: mentionsNorm.everyone
          ? 'Everyone was mentioned'
          : mentionsNorm.here
            ? 'Here was mentioned'
            : 'You were mentioned',
        body: content.substring(0, 200),
        tag: `mention:${message.id}`,
        projectId: conversation.projectId,
        conversationId: conversation.id,
        conversationType: conversation.type,
        messageId: message.id,
        seq: message.serverSeq == null ? undefined : Number(message.serverSeq),
      },
    })
  } catch (err) {
    logger.error({ err, messageId: message.id }, 'mention dispatch failed')
  }
}

export async function buildSharedRolesForConversation(
  conversationId: string,
  projectId: string | null,
  senderId: string,
  mentionRecipientIds: string[],
): Promise<Map<string, UserRole>> {
  const memberRows = projectId
    ? await prisma.projectMember.findMany({
        where: { projectId },
        select: { userId: true },
      })
    : await prisma.conversationMember.findMany({
        where: { conversationId },
        select: { userId: true },
      })

  const allIds = new Set<string>([
    ...memberRows.map((r: { userId: string }) => r.userId),
    ...mentionRecipientIds,
  ])
  allIds.delete(senderId)

  return loadRecipientRoles([...allIds])
}
