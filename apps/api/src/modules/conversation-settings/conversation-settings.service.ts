import { prisma } from '../../shared/lib/prisma'
import { isBdEquivalent } from '@agencyos/types'
import { checkConversationAccess } from '../../shared/lib/conversation-access'
import { signAvatarUrl } from '../../shared/lib/avatar'
import { canChangeProjectPhoto } from '../projects/projects.avatar.service'
import type { UpdateConversationSettingsInput } from './conversation-settings.schema'

type SettingsError = Error & { status: number }

function settingsError(status: number, message: string): SettingsError {
  return Object.assign(new Error(message), { status })
}

async function loadAccessibleConversation(conversationId: string, userId: string, role: string) {
  const access = await checkConversationAccess(userId, role, conversationId, 'read')
  if (!access.ok) {
    const status = access.reason === 'not-found' ? 404 : 403
    throw settingsError(status, status === 404 ? 'Conversation not found' : 'Access denied')
  }

  const conversation = await prisma.conversation.findUnique({
    where: { id: conversationId },
    select: {
      id: true,
      type: true,
      projectId: true,
      createdById: true,
      recordHuddlesByDefault: true,
      avatarUrl: true,
      project: { select: { avatarUrl: true } },
    },
  })
  if (!conversation || !['CHANNEL', 'PROJECT_CHAT'].includes(conversation.type)) {
    throw settingsError(404, 'Conversation settings not found')
  }
  return conversation
}

function canManageSettings(
  conversation: { type: string; createdById: string | null },
  userId: string,
  role: string,
): boolean {
  if (conversation.type === 'CHANNEL') return conversation.createdById === userId
  return role === 'OWNER' || isBdEquivalent(role)
}

type AccessibleConversation = Awaited<ReturnType<typeof loadAccessibleConversation>>

async function conversationPhoto(
  conversation: AccessibleConversation,
  userId: string,
  role: string,
) {
  if (conversation.type === 'PROJECT_CHAT' && conversation.projectId) {
    return {
      kind: 'project' as const,
      targetId: conversation.projectId,
      avatarUrl: await signAvatarUrl(conversation.project?.avatarUrl),
      canChange: await canChangeProjectPhoto(conversation.projectId, userId, role),
    }
  }
  return {
    kind: 'channel' as const,
    targetId: conversation.id,
    avatarUrl: await signAvatarUrl(conversation.avatarUrl),
    canChange: true,
  }
}

export async function getConversationSettings(
  conversationId: string,
  userId: string,
  role: string,
) {
  const conversation = await loadAccessibleConversation(conversationId, userId, role)
  return {
    recordHuddlesByDefault: conversation.recordHuddlesByDefault,
    canManage: canManageSettings(conversation, userId, role),
    photo: await conversationPhoto(conversation, userId, role),
  }
}

export async function updateConversationSettings(
  conversationId: string,
  userId: string,
  role: string,
  input: UpdateConversationSettingsInput,
) {
  const conversation = await loadAccessibleConversation(conversationId, userId, role)
  if (!canManageSettings(conversation, userId, role)) {
    throw settingsError(403, 'Only conversation member managers can update settings')
  }

  const updated = await prisma.conversation.update({
    where: { id: conversationId },
    data: { recordHuddlesByDefault: input.recordHuddlesByDefault },
    select: { recordHuddlesByDefault: true },
  })
  return {
    ...updated,
    canManage: true as const,
    photo: await conversationPhoto(conversation, userId, role),
  }
}
