import type { ReactElement } from 'react'
import type { ChatMessage as ChatMessageType } from '@/shared/lib/chat-store'
import { HuddleStartedMessage } from '@/features/calls'
import { CelebrationCard, isCelebrationMessage } from './celebration-card'
import { ContextNudgeCard, isContextNudgeMessage } from './context-nudge-card'

export function renderSpecialMessage(
  message: ChatMessageType,
  senderName: string,
  onReply: (messageId: string) => void,
  onAskGhazi?: () => void,
): ReactElement | null {
  if (message.messageType === 'HUDDLE_STARTED') {
    return <HuddleStartedMessage message={message} onReply={onReply} />
  }
  if (isCelebrationMessage(message.metadata)) {
    return (
      <CelebrationCard
        metadata={message.metadata}
        actorName={message.sender ? senderName : 'Someone'}
      />
    )
  }
  if (isContextNudgeMessage(message.metadata)) {
    return <ContextNudgeCard metadata={message.metadata} onAskGhazi={onAskGhazi} />
  }
  return null
}
