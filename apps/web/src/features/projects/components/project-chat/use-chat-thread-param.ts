import { useCallback } from 'react'
import { useSearchParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/shared/lib/api'
import { useChatStore, type ChatMessage } from '@/shared/lib/chat-store'

export interface UnreadThreadSummary {
  parentMessageId: string
  firstUnreadReplyId: string
  unreadReplyCount: number
  firstUnreadAt: string
}

interface UnreadThreadsResponse {
  replyCount: number
  threadCount: number
  threads: UnreadThreadSummary[]
}

interface MessageContextResponse {
  before: ChatMessage[]
  parent: ChatMessage
  after: ChatMessage[]
}

export function useUnreadThreads(conversationId: string) {
  return useQuery<UnreadThreadsResponse>({
    queryKey: ['unread-threads', conversationId],
    queryFn: async () => {
      const response = await api.get(`/conversations/${conversationId}/threads/unread`)
      return response.data
    },
    refetchInterval: 30_000,
  })
}

export async function openUnreadThread(input: {
  summary: Pick<UnreadThreadSummary, 'parentMessageId' | 'firstUnreadReplyId'>
  loadContext: () => Promise<MessageContextResponse>
  setParams: (parentMessageId: string, replyId: string) => void
  scrollToParent: (parentMessageId: string) => void
  nextFrame?: () => Promise<void>
}) {
  const context = await input.loadContext()
  useChatStore.getState().mergeMessages([...context.before, context.parent, ...context.after])
  input.setParams(input.summary.parentMessageId, input.summary.firstUnreadReplyId)
  await (input.nextFrame ?? nextAnimationFrame)()
  input.scrollToParent(input.summary.parentMessageId)
}

function nextAnimationFrame() {
  return new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
}

export function useChatThreadParam() {
  const [searchParams, setSearchParams] = useSearchParams()
  const threadParam = searchParams.get('thread')
  const messageParam = searchParams.get('message')

  const setThreadParentId = useCallback(
    (next: string | null) => {
      setSearchParams(
        (prev) => {
          const params = new URLSearchParams(prev)
          if (next) {
            params.set('thread', next)
          } else {
            params.delete('thread')
            params.delete('message')
          }
          return params
        },
        { replace: true },
      )
    },
    [setSearchParams],
  )

  const clearMessageParam = useCallback(() => {
    setSearchParams(
      (prev) => {
        const params = new URLSearchParams(prev)
        params.delete('message')
        return params
      },
      { replace: true },
    )
  }, [setSearchParams])

  return {
    threadParentId: threadParam,
    messageParam,
    setThreadParentId,
    setSearchParams,
    clearMessageParam,
  }
}
