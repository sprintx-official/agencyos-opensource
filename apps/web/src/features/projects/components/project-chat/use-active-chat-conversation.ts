import { useEffect } from 'react'
import { useChatStore } from '@/shared/lib/chat-store'

export function useActiveChatConversation(conversationId: string): void {
  useEffect(() => {
    const store = useChatStore.getState()
    store.setActiveConversation(conversationId)
    store.clearConversationUnread(conversationId)
    return () => {
      const current = useChatStore.getState()
      if (current.activeConversationId === conversationId) current.setActiveConversation(null)
    }
  }, [conversationId])
}
