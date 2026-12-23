import { useCallback } from 'react'
import { useChatStore } from '@/shared/lib/chat-store'

export type JumpTarget = { date: string } | 'first'

const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))

export function useChatJumpToDate(
  loadOlderMessages: () => Promise<void>,
  scrollToMessage: (messageId: string) => void,
) {
  return useCallback(
    async (target: JumpTarget) => {
      const start = target === 'first' ? null : new Date(`${target.date}T00:00:00`)
      let messages = useChatStore.getState().messages
      while (messages.length > 0 && (!start || new Date(messages[0].sentAt) > start)) {
        const oldestId = messages[0].id
        await loadOlderMessages()
        messages = useChatStore.getState().messages
        if (messages[0]?.id === oldestId) break
      }
      if (messages.length === 0) return

      const destination = start
        ? (messages.find((m) => new Date(m.sentAt) >= start) ?? messages[messages.length - 1])
        : messages[0]
      await nextFrame()
      await nextFrame()
      scrollToMessage(destination.id)
    },
    [loadOlderMessages, scrollToMessage],
  )
}
