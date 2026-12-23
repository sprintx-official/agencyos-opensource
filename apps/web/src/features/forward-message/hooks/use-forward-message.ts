import { useCallback, useState } from 'react'
import { toast } from 'sonner'
import { useChatSocket } from '@/shared/lib/chat-socket-singleton'

interface ForwardResult {
  ok: boolean
  count?: number
  error?: string
}

export function useForwardMessage() {
  const { socket } = useChatSocket()
  const [isSending, setIsSending] = useState(false)

  const forward = useCallback(
    (sourceMessageId: string, targetConversationIds: string[]): Promise<ForwardResult> => {
      return new Promise((resolve) => {
        if (!socket?.connected) {
          toast.error('Not connected')
          resolve({ ok: false, error: 'not-connected' })
          return
        }
        setIsSending(true)
        socket.emit(
          'chat:forward',
          { sourceMessageId, targetConversationIds },
          (res: ForwardResult) => {
            setIsSending(false)
            if (res.ok) {
              const n = res.count ?? targetConversationIds.length
              toast.success(`Forwarded to ${n} ${n === 1 ? 'destination' : 'destinations'}`)
            } else {
              toast.error(res.error ? `Failed to forward: ${res.error}` : 'Failed to forward')
            }
            resolve(res)
          },
        )
      })
    },
    [socket],
  )

  return { forward, isSending }
}
