import { useCallback } from 'react'
import type { SetURLSearchParams } from 'react-router'
import { toast } from 'sonner'
import { api } from '@/shared/lib/api'
import {
  openUnreadThread,
  useUnreadThreads,
  type UnreadThreadSummary,
} from './use-chat-thread-param'

interface UseUnreadThreadNavigationInput {
  conversationId: string
  closeSidePanels: () => void
  handleScrollToMessage: (messageId: string) => void
  setSearchParams: SetURLSearchParams
}

export function useUnreadThreadNavigation({
  conversationId,
  closeSidePanels,
  handleScrollToMessage,
  setSearchParams,
}: UseUnreadThreadNavigationInput) {
  const { data: unreadThreads } = useUnreadThreads(conversationId)
  const navigateToUnreadThread = useCallback(
    async (summary: UnreadThreadSummary) => {
      closeSidePanels()
      try {
        await openUnreadThread({
          summary,
          loadContext: async () => {
            const response = await api.get(
              `/conversations/${conversationId}/messages/${summary.parentMessageId}/context`,
            )
            return response.data
          },
          setParams: (parentMessageId, replyId) => {
            setSearchParams(
              (previous) => {
                const params = new URLSearchParams(previous)
                params.set('thread', parentMessageId)
                params.set('message', replyId)
                return params
              },
              { replace: true },
            )
          },
          scrollToParent: handleScrollToMessage,
        })
      } catch {
        toast.error('Could not open unread thread')
      }
    },
    [closeSidePanels, conversationId, handleScrollToMessage, setSearchParams],
  )

  return { unreadThreads, navigateToUnreadThread }
}
