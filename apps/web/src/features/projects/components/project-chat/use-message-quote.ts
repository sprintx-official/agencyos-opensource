import { useCallback } from 'react'
import { useChatStore, type ChatMessage } from '@/shared/lib/chat-store'
import { composerScopeKey, useQuoteStore } from './chat-quote'
import type { QuotedMessage } from '@/shared/lib/chat-store-types'
import { toQuotedMessage } from './quoted-message-preview'

export function useMessageQuote(message: ChatMessage): {
  quoted: QuotedMessage | null
  startQuote: () => void
} {
  const setQuoting = useQuoteStore((s) => s.setQuoting)
  const localQuoted = useChatStore((s) => {
    if (message.quotedMessage || !message.quotedMessageId) return null
    return s.messages.find((m) => m.id === message.quotedMessageId) ?? null
  })

  const startQuote = useCallback(() => {
    setQuoting(
      composerScopeKey(message.conversationId, message.parentMessageId),
      toQuotedMessage(message),
    )
  }, [message, setQuoting])

  const quoted = message.quotedMessage ?? (localQuoted ? toQuotedMessage(localQuoted) : null)

  return { quoted, startQuote }
}
