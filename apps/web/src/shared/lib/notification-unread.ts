import { useChatStore } from './chat-store'

export function shouldIncrementBellUnread(data?: Record<string, unknown>): boolean {
  return data?.type !== 'MESSAGE'
}

export function applyConversationUnreadFromNotification(data?: Record<string, unknown>): void {
  const conversationId = typeof data?.conversationId === 'string' ? data.conversationId : null
  if (!conversationId) return

  const store = useChatStore.getState()
  if (store.activeConversationId !== conversationId) {
    store.incrementConversationUnread(conversationId)
  }
}
