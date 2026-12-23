import type { ConversationInfo, UserRole } from '@agencyos/types'

export function canCreateChannelForRole(role: UserRole | undefined): boolean {
  return Boolean(role && role !== 'CLIENT')
}

export function canManageChannelForUser(
  conversation: Pick<ConversationInfo, 'type' | 'createdBy'> | null,
  userId: string | undefined,
): boolean {
  return Boolean(
    conversation?.type === 'CHANNEL' && userId && conversation.createdBy?.id === userId,
  )
}
