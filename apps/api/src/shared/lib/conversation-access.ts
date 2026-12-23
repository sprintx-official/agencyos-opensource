import type { ConversationType } from '@prisma/client'
import { isBdEquivalent } from '@agencyos/types'
import { hasClientDirectConversationAccess } from '../../modules/client-chat/client-chat-access.service'
import { checkProjectAccess } from '../access/project-access'
import { prisma } from './prisma'

export type ConversationAccessMode = 'read' | 'write'

export interface ConversationLite {
  id: string
  type: ConversationType
  projectId: string | null
  accountId: string | null
  deletedAt: Date | null
}

export type ConversationAccessResult =
  | { ok: true; conversation: ConversationLite }
  | {
      ok: false
      conversation: ConversationLite | null
      reason: 'not-found' | 'forbidden' | 'not-supported'
    }

export async function checkConversationAccess(
  userId: string,
  role: string,
  conversationId: string,
  mode: ConversationAccessMode,
): Promise<ConversationAccessResult> {
  const convo = await prisma.conversation.findUnique({
    where: { id: conversationId },
    select: {
      id: true,
      type: true,
      projectId: true,
      accountId: true,
      deletedAt: true,
    },
  })
  if (!convo || convo.deletedAt) {
    return { ok: false, conversation: null, reason: 'not-found' }
  }

  if (convo.type === 'IMPORTED') {
    if (mode === 'write') return { ok: false, conversation: convo, reason: 'not-supported' }
    if (role === 'OWNER') return { ok: true, conversation: convo }
    if (role === 'BD_MANAGER' && convo.accountId) return { ok: true, conversation: convo }
    if (isBdEquivalent(role) && convo.accountId) {
      const acc = await prisma.account.findFirst({
        where: {
          id: convo.accountId,
          OR: [{ createdById: userId }, { assignments: { some: { userId } } }],
        },
        select: { id: true },
      })
      return acc
        ? { ok: true, conversation: convo }
        : { ok: false, conversation: convo, reason: 'forbidden' }
    }
    return { ok: false, conversation: convo, reason: 'forbidden' }
  }

  if (convo.type === 'PROJECT_CHAT') {
    if (role === 'CLIENT') {
      return { ok: false, conversation: convo, reason: 'forbidden' }
    }
    if (!convo.projectId) {
      return { ok: false, conversation: convo, reason: 'forbidden' }
    }
    const ok = await checkProjectAccess(userId, role, convo.projectId)
    return ok
      ? { ok: true, conversation: convo }
      : { ok: false, conversation: convo, reason: 'forbidden' }
  }

  if (convo.type === 'CHANNEL') {
    const member = await prisma.conversationMember.findUnique({
      where: { conversationId_userId: { conversationId, userId } },
      select: { id: true },
    })
    return member
      ? { ok: true, conversation: convo }
      : { ok: false, conversation: convo, reason: 'forbidden' }
  }

  if (convo.type === 'DIRECT') {
    if (role === 'CLIENT') {
      const allowed = await hasClientDirectConversationAccess(userId, conversationId)
      return allowed
        ? { ok: true, conversation: convo }
        : { ok: false, conversation: convo, reason: 'forbidden' }
    }
    const member = await prisma.conversationMember.findUnique({
      where: { conversationId_userId: { conversationId, userId } },
      select: { id: true },
    })
    return member
      ? { ok: true, conversation: convo }
      : { ok: false, conversation: convo, reason: 'forbidden' }
  }

  return { ok: false, conversation: convo, reason: 'forbidden' }
}
