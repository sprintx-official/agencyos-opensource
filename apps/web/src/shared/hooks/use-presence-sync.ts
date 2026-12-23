import { useEffect } from 'react'
import { toast } from 'sonner'
import { api } from '@/shared/lib/api'
import { useAuthStore } from '@/shared/lib/auth'
import { useChatSocket } from '@/shared/lib/chat-socket-singleton'
import { usePresenceStore } from '@/shared/lib/presence-store'

export function usePresenceSync() {
  const accessToken = useAuthStore((s) => s.accessToken)
  const { socket } = useChatSocket()
  const setOnlineUserIds = usePresenceStore((s) => s.setOnlineUserIds)

  useEffect(() => {
    if (!accessToken) return
    let cancelled = false
    api
      .get('/presence')
      .then((res) => {
        if (!cancelled) setOnlineUserIds(res.data.data ?? [])
      })
      .catch((err) => {
        const status = (err as { response?: { status?: number } })?.response?.status
        if (status && status >= 500) {
          toast.error('Could not load presence — some online indicators may be stale')
        }
        // 401 is handled by axios interceptor; network errors are recoverable on next socket event.
      })
    return () => {
      cancelled = true
    }
  }, [accessToken, setOnlineUserIds])

  useEffect(() => {
    if (!socket) return
    function onUpdate(payload: { userIds: string[] }) {
      setOnlineUserIds(payload.userIds)
    }
    socket.on('presence:update', onUpdate)
    return () => {
      socket.off('presence:update', onUpdate)
    }
  }, [socket, setOnlineUserIds])
}
