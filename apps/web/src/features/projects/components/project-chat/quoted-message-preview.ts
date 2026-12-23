import type { ChatMessage } from '@/shared/lib/chat-store'
import type { QuotedMessage } from '@/shared/lib/chat-store-types'
import { chatUserName } from './chat-user-name'

export function toQuotedMessage(message: ChatMessage): QuotedMessage {
  return {
    id: message.id,
    content: message.content,
    senderId: message.senderId,
    messageType: message.messageType,
    sentAt: message.sentAt,
    deletedAt: message.deletedAt,
    metadata: message.metadata,
    sender: message.sender,
  }
}

export function quoteSenderName(quoted: QuotedMessage, currentUserId?: string): string {
  if (currentUserId && quoted.senderId === currentUserId) return 'You'
  if (quoted.sender) return chatUserName(quoted.sender) || 'Unknown'
  return quoted.externalSenderName?.trim() || 'Unknown'
}

export function quotePreviewText(quoted: QuotedMessage): string {
  if (quoted.deletedAt) return 'Message deleted'
  const text = stripFormatting(quoted.content)
  if (text) return text
  const files = (quoted.metadata?.files || []) as Array<{ fileName?: string; mimeType?: string }>
  const first = files[0]
  if (!first) return 'Message'
  if (files.length > 1) return `${files.length} attachments`
  if (first.mimeType?.startsWith('image/')) return 'Photo'
  if (first.mimeType?.startsWith('video/')) return 'Video'
  if (first.mimeType?.startsWith('audio/')) return 'Voice message'
  return first.fileName || 'Attachment'
}

function stripFormatting(content: string): string {
  return content
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/```[\s\S]*?```/g, 'code')
    .replace(/[`*_>#~]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}
