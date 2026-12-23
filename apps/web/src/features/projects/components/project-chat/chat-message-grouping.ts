import type { ChatMessage } from '@/shared/lib/chat-store'

type ChatMessageGroupingMode = 'first' | 'continuation'

export function getChatMessageGroupingMode(
  previous: ChatMessage | null,
  current: ChatMessage,
  dividerBefore: boolean,
): ChatMessageGroupingMode {
  if (
    dividerBefore ||
    previous === null ||
    current.senderId === null ||
    current.senderId !== previous.senderId ||
    current.messageType === 'SYSTEM' ||
    previous.messageType === 'SYSTEM' ||
    (current.threadReplyCount || 0) > 0 ||
    (previous.threadReplyCount || 0) > 0
  ) {
    return 'first'
  }

  const gap = new Date(current.sentAt).getTime() - new Date(previous.sentAt).getTime()
  return gap < 5 * 60 * 1000 ? 'continuation' : 'first'
}
