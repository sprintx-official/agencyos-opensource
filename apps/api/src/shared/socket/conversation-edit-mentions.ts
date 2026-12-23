import type { Server } from 'socket.io'
import type { Prisma } from '@prisma/client'
import type { ConversationLite } from '../lib/conversation-access'
import { type NormalizedMentions, resolveMentionRecipients } from './conversation-mentions'
import { buildSharedRolesForConversation, dispatchForMentions } from './conversation-notifications'
import { GHAZI_USER_ID } from '../../modules/project-assistant/ghazi.constants'

interface EditedMessage {
  id: string
  conversationId: string
  parentMessageId: string | null
  projectId: string | null
  metadata?: unknown
}

interface NotifyNewEditedMentionsInput {
  io: Server
  conversation: ConversationLite
  message: EditedMessage
  previousMentions: NormalizedMentions
  nextMentions: NormalizedMentions
  senderId: string
  content: string
}

export function replaceMentionMetadata(
  metadata: Prisma.JsonValue | null,
  mentions: NormalizedMentions,
): Prisma.InputJsonObject {
  const current = (
    metadata && typeof metadata === 'object' && !Array.isArray(metadata) ? { ...metadata } : {}
  ) as Record<string, unknown>
  const { mentions: _mentions, ...next } = current

  if (mentions.userIds.length > 0 || mentions.everyone || mentions.here) {
    return {
      ...next,
      mentions: {
        userIds: [...mentions.userIds],
        everyone: mentions.everyone,
        here: mentions.here,
      },
    } as Prisma.InputJsonObject
  }
  return next as Prisma.InputJsonObject
}

function newMentionRecipientIds(previousIds: string[], nextIds: string[]): string[] {
  const previous = new Set(previousIds)
  return [...new Set(nextIds)].filter((id) => !previous.has(id))
}

export async function notifyNewEditedMentions({
  io,
  conversation,
  message,
  previousMentions,
  nextMentions,
  senderId,
  content,
}: NotifyNewEditedMentionsInput): Promise<void> {
  const [previousRecipients, nextRecipients] = await Promise.all([
    resolveMentionRecipients(io, conversation, previousMentions, senderId),
    resolveMentionRecipients(io, conversation, nextMentions, senderId),
  ])
  const addedRecipients = newMentionRecipientIds(previousRecipients, nextRecipients).filter(
    (id) => id !== GHAZI_USER_ID,
  )
  if (addedRecipients.length === 0) return

  const recipientRoles = await buildSharedRolesForConversation(
    conversation.id,
    conversation.projectId,
    senderId,
    addedRecipients,
  )
  await dispatchForMentions({
    io,
    conversation,
    message,
    mentionRecipientIds: addedRecipients,
    mentionsNorm: nextMentions,
    content,
    recipientRoles,
  })
}
