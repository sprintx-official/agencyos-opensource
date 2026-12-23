import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { io } from 'socket.io-client'
import { useAuthStore } from '@/shared/lib/auth'
import { SOCKET_URL } from '@/shared/lib/api'

// Opens its own socket because useConversationSocket doesn't expose one.
export function useMessageReferenceInvalidation(conversationId: string | undefined) {
  const qc = useQueryClient()
  const accessToken = useAuthStore((s) => s.accessToken)
  const userId = useAuthStore((s) => s.user?.id)

  useEffect(() => {
    if (!conversationId || !accessToken || !userId) return

    const socket = io(SOCKET_URL, {
      auth: { token: accessToken },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      timeout: 10000,
    })

    const onGranted = (_payload: { docId: string; userId: string }) => {
      qc.invalidateQueries({ queryKey: ['chat-messages', conversationId] })
    }

    socket.on('doc:access-granted', onGranted)

    return () => {
      socket.off('doc:access-granted', onGranted)
      socket.disconnect()
    }
  }, [conversationId, accessToken, userId, qc])
}
