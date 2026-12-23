import { useCallback, useEffect, useState } from 'react'
import type { SetURLSearchParams } from 'react-router'
import type { ChatMessage } from '@/shared/lib/chat-store'
import { useChatJumpToDate } from './use-chat-jump-to-date'

interface UseChatMessageHighlightInput {
  messages: ChatMessage[]
  messageParam: string | null
  threadParam: string | null
  setSearchParams: SetURLSearchParams
  loadOlderMessages: () => Promise<void>
}

export function useChatMessageHighlight({
  messages,
  messageParam,
  threadParam,
  setSearchParams,
  loadOlderMessages,
}: UseChatMessageHighlightInput) {
  const [highlightedMessageId, setHighlightedMessageId] = useState<string | null>(null)

  const handleScrollToMessage = useCallback((messageId: string) => {
    const el = document.getElementById(`msg-${messageId}`)
    if (!el) return
    el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    setHighlightedMessageId(messageId)
    setTimeout(() => setHighlightedMessageId(null), 2000)
  }, [])

  useEffect(() => {
    if (!messageParam || threadParam) return
    if (messages.length === 0) return
    const el = document.getElementById(`msg-${messageParam}`)
    if (!el) return
    el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    setHighlightedMessageId(messageParam)
    const timer = setTimeout(() => {
      setHighlightedMessageId(null)
      setSearchParams(
        (prev) => {
          const params = new URLSearchParams(prev)
          params.delete('message')
          return params
        },
        { replace: true },
      )
    }, 2000)
    return () => clearTimeout(timer)
  }, [messageParam, threadParam, messages.length, setSearchParams])

  const jumpToDate = useChatJumpToDate(loadOlderMessages, handleScrollToMessage)

  return { highlightedMessageId, handleScrollToMessage, jumpToDate }
}
