import type { ConversationType, SenderType } from './message'
import type { UserPublic } from './user'

export const FORWARDABLE_CONVERSATION_TYPES = [
  'PROJECT_CHAT',
  'CHANNEL',
  'DIRECT',
] as const satisfies readonly ConversationType[]

export type ForwardableConversationType = (typeof FORWARDABLE_CONVERSATION_TYPES)[number]

export function isForwardableConversationType(
  type: ConversationType | string | null | undefined,
): type is ForwardableConversationType {
  if (!type) return false
  return (FORWARDABLE_CONVERSATION_TYPES as readonly string[]).includes(type)
}

export interface ForwardedFromMetadata {
  messageId: string
  conversationId: string
  sentAt: string
  senderName: string
  senderType: SenderType
  senderId?: string | null
  accountContactId?: string | null
  sourceLabel?: string
  sender?: UserPublic | null
  mentionedUsers?: UserPublic[]
}
