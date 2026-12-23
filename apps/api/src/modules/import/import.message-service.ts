import { prisma } from '../../shared/lib/prisma'
import { SenderType, MessageType, ConversationType, Prisma } from '@prisma/client'
import {
  findImportedMessage,
  addMessageToConversation,
  messageDetailInclude,
} from './import.conversations-service'
import { signAllAvatars } from '../../shared/lib/avatar'
import { bumpUpdatedSeq } from '../chat-sync/seq'

type UpdateMessageInput = {
  content?: string
  senderType?: 'TEAM_MEMBER' | 'CLIENT_CONTACT'
  externalSenderName?: string
  senderId?: string
  sentAt?: string
  messageType?: string
  metadata?: Record<string, unknown>
}

type UpdateMessageResult =
  | { error: 'NOT_FOUND' }
  | { error: 'NOT_IMPORTED' }
  | { error: 'EMPTY_CONTENT' }
  | { error: 'INVALID_SENDER_TYPE' }
  | { error: 'INVALID_SENT_AT' }
  | { error: 'INVALID_MESSAGE_TYPE'; validTypes: string[] }
  | { error: 'NO_FIELDS' }
  | { error: 'STALE_MESSAGE' }
  | { data: Awaited<ReturnType<typeof prisma.message.update>> }

export async function updateImportedMessage(
  messageId: string,
  editorId: string,
  input: UpdateMessageInput,
): Promise<UpdateMessageResult> {
  const message = await findImportedMessage(messageId)
  if (!message) return { error: 'NOT_FOUND' }
  if (message.conversation.type !== ConversationType.IMPORTED) return { error: 'NOT_IMPORTED' }

  const data: Prisma.MessageUpdateInput = {}
  const { content, senderType, externalSenderName, senderId, sentAt, messageType, metadata } = input

  if (content !== undefined) {
    if (!content.trim()) return { error: 'EMPTY_CONTENT' }
    data.content = content.trim()
    data.isEdited = true
    data.editedAt = new Date()
    data.editedBy = { connect: { id: editorId } }
  }

  if (senderType !== undefined) {
    if (senderType !== 'TEAM_MEMBER' && senderType !== 'CLIENT_CONTACT')
      return { error: 'INVALID_SENDER_TYPE' }
    data.senderType = senderType as SenderType
    if (senderType === 'TEAM_MEMBER') data.accountContact = { disconnect: true }
    else data.sender = { disconnect: true }
  }

  if (externalSenderName !== undefined) data.externalSenderName = externalSenderName

  if (senderId !== undefined) {
    data.sender = { connect: { id: senderId } }
    data.senderType = SenderType.TEAM_MEMBER
    data.accountContact = { disconnect: true }
  }

  if (sentAt !== undefined) {
    const parsed = new Date(sentAt)
    if (isNaN(parsed.getTime())) return { error: 'INVALID_SENT_AT' }
    data.sentAt = parsed
    data.isEdited = true
    data.editedAt = new Date()
    data.editedBy = { connect: { id: editorId } }
  }

  if (messageType !== undefined) {
    const validTypes = ['TEXT', 'FILE', 'SYSTEM', 'MEETING_TRANSCRIPT']
    if (!validTypes.includes(messageType)) return { error: 'INVALID_MESSAGE_TYPE', validTypes }
    data.messageType = messageType as MessageType
    data.isEdited = true
    data.editedAt = new Date()
    data.editedBy = { connect: { id: editorId } }
  }

  if (metadata !== undefined || content !== undefined) {
    const existing = (message.metadata as Record<string, unknown>) || {}
    const merged: Record<string, unknown> = { ...existing }
    for (const [key, value] of Object.entries(metadata ?? {})) {
      if (key === 'agentReview') continue
      if (value === null) delete merged[key]
      else merged[key] = value
    }
    if (content !== undefined) delete merged.agentReview
    data.metadata = merged as Prisma.InputJsonValue
    data.isEdited = true
    data.editedAt = new Date()
    data.editedBy = { connect: { id: editorId } }
  }

  if (Object.keys(data).length === 0) return { error: 'NO_FIELDS' }

  try {
    const updated = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const row = await tx.message.update({
        where: { id: messageId, updatedAt: message.updatedAt },
        data,
        include: messageDetailInclude,
      })
      return { ...row, updatedSeq: await bumpUpdatedSeq(tx, message.conversationId, messageId) }
    })
    return { data: await signAllAvatars(updated) }
  } catch (err) {
    if ((err as { code?: string }).code === 'P2025') return { error: 'STALE_MESSAGE' }
    throw err
  }
}

type AddMessageInput = {
  content?: string
  messageType?: 'TEXT' | 'FILE' | 'SYSTEM'
  senderType?: 'TEAM_MEMBER' | 'CLIENT_CONTACT'
  senderId?: string
  accountContactId?: string
  externalSenderName?: string
  sentAt?: string
  metadata?: Record<string, unknown>
  currentUserId: string
}

type AddMessageResult =
  | { error: 'INVALID_TYPE'; validTypes: string[] }
  | { error: 'CONTENT_REQUIRED' }
  | { error: 'SYSTEM_CARD_REQUIRED'; validCards: string[] }
  | { error: 'INVALID_SENDER_TYPE' }
  | { error: 'CLIENT_CONTACT_REQUIRED' }
  | { error: 'INVALID_SENT_AT' }
  | { error: 'NOT_FOUND' }
  | { data: Awaited<ReturnType<typeof addMessageToConversation>> }

export async function addImportedMessage(
  conversationId: string,
  input: AddMessageInput,
): Promise<AddMessageResult> {
  const {
    content,
    messageType = 'TEXT',
    senderType,
    senderId,
    accountContactId,
    externalSenderName,
    sentAt,
    metadata,
    currentUserId,
  } = input
  const validTypes = ['TEXT', 'FILE', 'SYSTEM']
  if (!validTypes.includes(messageType)) return { error: 'INVALID_TYPE', validTypes }
  if (messageType === 'TEXT' && !content?.trim()) return { error: 'CONTENT_REQUIRED' }
  if (messageType === 'SYSTEM') {
    const validCards = ['VIDEO_CALL', 'CUSTOM_OFFER', 'ORDER_REQUEST']
    if (!metadata?.systemCardType || !validCards.includes(metadata.systemCardType as string))
      return { error: 'SYSTEM_CARD_REQUIRED', validCards }
  }
  const resolvedSenderType = senderType || 'TEAM_MEMBER'
  if (resolvedSenderType !== 'TEAM_MEMBER' && resolvedSenderType !== 'CLIENT_CONTACT')
    return { error: 'INVALID_SENDER_TYPE' }
  let resolvedSenderId: string | undefined = undefined
  let resolvedAccountContactId: string | undefined = undefined
  if (resolvedSenderType === 'TEAM_MEMBER') {
    resolvedSenderId = senderId || currentUserId
  } else {
    if (!accountContactId) return { error: 'CLIENT_CONTACT_REQUIRED' }
    resolvedAccountContactId = accountContactId
  }
  let resolvedSentAt = new Date()
  if (sentAt) {
    const parsed = new Date(sentAt)
    if (isNaN(parsed.getTime())) return { error: 'INVALID_SENT_AT' }
    resolvedSentAt = parsed
  }
  const conversation = await prisma.conversation.findFirst({
    where: { id: conversationId, type: ConversationType.IMPORTED, deletedAt: null },
    select: { id: true, accountId: true, projectId: true, platform: true },
  })
  if (!conversation) return { error: 'NOT_FOUND' }
  const created = await addMessageToConversation(
    conversationId,
    {
      content,
      messageType,
      senderType: resolvedSenderType,
      senderId: resolvedSenderId,
      accountContactId: resolvedAccountContactId,
      externalSenderName,
      sentAt: resolvedSentAt,
      metadata: Object.fromEntries(
        Object.entries(metadata ?? {}).filter(([key]) => key !== 'agentReview'),
      ),
    },
    {
      accountId: conversation.accountId,
      projectId: conversation.projectId,
      platform: conversation.platform,
    },
  )
  return { data: created }
}
