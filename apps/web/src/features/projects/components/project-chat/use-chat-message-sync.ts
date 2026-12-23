import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/shared/lib/api'
import { useAuthStore } from '@/shared/lib/auth'
import { useChatStore, type ChatMessage as ChatMessageType } from '@/shared/lib/chat-store'
import {
  useChatOutbox,
  outboxItemToMessage,
} from '@/features/projects/components/project-chat/chat-outbox'

interface UseChatMessageSyncInput {
  conversationId: string
  messagesUrl: string
}

export function useChatMessageSync({ conversationId, messagesUrl }: UseChatMessageSyncInput) {
  const [hasMore, setHasMore] = useState(false)
  const lastReadTimestampRef = useRef<string | null>(null)

  const { data: messagesData, isLoading } = useQuery<{
    data: ChatMessageType[]
    hasMore: boolean
  }>({
    queryKey: ['chat-messages', conversationId],
    queryFn: async () => {
      const res = await api.get(messagesUrl)
      return res.data
    },
  })

  const lastSyncedDataRef = useRef<typeof messagesData>(null)
  useEffect(() => {
    if (messagesData && messagesData !== lastSyncedDataRef.current) {
      lastSyncedDataRef.current = messagesData
      useChatStore.getState().setMessages(messagesData.data)
      if (conversationId) {
        const sender = useAuthStore.getState().user
        const queued = useChatOutbox
          .getState()
          .getByConversation(conversationId)
          .filter((i) => !i.parentMessageId || i.alsoSendToMain)
        for (const item of queued) {
          useChatStore
            .getState()
            .addMessage(
              outboxItemToMessage(
                item,
                sender
                  ? { id: sender.id, firstName: sender.firstName, lastName: sender.lastName }
                  : null,
              ),
            )
        }
      }
      setHasMore(messagesData.hasMore)
      if (messagesData.data.length > 0) {
        lastReadTimestampRef.current = messagesData.data[messagesData.data.length - 1].sentAt
      }
    }
  }, [messagesData, conversationId])

  useEffect(() => {
    return () => {
      useChatStore.getState().reset()
      lastSyncedDataRef.current = null
    }
  }, [conversationId])

  return { messagesData, isLoading, hasMore, setHasMore, lastReadTimestampRef }
}
