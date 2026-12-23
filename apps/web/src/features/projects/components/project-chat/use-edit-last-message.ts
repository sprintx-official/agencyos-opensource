import { useCallback } from 'react'
import { useChatStore } from '@/shared/lib/chat-store'

export function useEditLastMessage(userId: string | undefined) {
  const setEditingMessageId = useChatStore((s) => s.setEditingMessageId)

  return useCallback(() => {
    if (!userId) return
    const messages = useChatStore.getState().messages
    for (let i = messages.length - 1; i >= 0; i--) {
      const m = messages[i]
      if (m.id.startsWith('pending-')) continue
      if (m.errored) continue
      if (m.deletedAt) continue
      if (m.senderId !== userId) continue
      if (m.messageType !== 'TEXT' && m.messageType !== 'FILE') continue
      setEditingMessageId(m.id)
      return
    }
  }, [userId, setEditingMessageId])
}
