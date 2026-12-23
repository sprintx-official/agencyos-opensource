import type { ChatMessage, ChatUser } from '@/shared/lib/chat-store'
import { ForwardedMessageCard } from './forwarded-message-card'

interface ForwardedMessagePreviewProps {
  message: ChatMessage
  members?: Array<{ user: ChatUser; isOnline: boolean }>
}

export function ForwardedMessagePreview({ message, members }: ForwardedMessagePreviewProps) {
  const senderName = message.sender
    ? `${message.sender.firstName} ${message.sender.lastName}`.trim()
    : 'Unknown'

  const forwardedFrom = {
    senderName,
    sentAt: message.sentAt,
    sender: message.sender
      ? {
          id: message.sender.id,
          firstName: message.sender.firstName,
          lastName: message.sender.lastName,
          avatarUrl: message.sender.avatarUrl ?? null,
        }
      : null,
  }

  return (
    <ForwardedMessageCard
      content={message.content}
      metadata={message.metadata}
      forwardedFrom={forwardedFrom}
      members={members}
    />
  )
}
