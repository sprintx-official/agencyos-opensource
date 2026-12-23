import { useEffect, useState, useRef } from 'react'
import { io, Socket } from 'socket.io-client'
import { useAuthStore } from '@/shared/lib/auth'
import { SOCKET_URL } from '@/shared/lib/api'

const HEARTBEAT_INTERVAL = 2 * 60 * 1000

type BlockerLockConnection = 'connecting' | 'connected' | 'disconnected'

interface BlockerLockState {
  isLocked: boolean
  lockedBy: string | null
  isOwnLock: boolean
  connection: BlockerLockConnection
}

export function useBlockerLock(blockerId: string) {
  const accessToken = useAuthStore((s) => s.accessToken)
  const userId = useAuthStore((s) => s.user?.id)
  const userFirstName = useAuthStore((s) => s.user?.firstName)
  const userLastName = useAuthStore((s) => s.user?.lastName)
  const [lockState, setLockState] = useState<BlockerLockState>({
    isLocked: false,
    lockedBy: null,
    isOwnLock: false,
    connection: 'connecting',
  })
  const socketRef = useRef<Socket | null>(null)
  const heartbeatRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const userNameRef = useRef<string>('Someone')
  userNameRef.current =
    userFirstName || userLastName
      ? `${userFirstName ?? ''} ${userLastName ?? ''}`.trim()
      : 'Someone'

  useEffect(() => {
    if (!accessToken || !blockerId) return

    const socket = io(SOCKET_URL, {
      auth: { token: accessToken },
      transports: ['websocket', 'polling'],
    })
    socketRef.current = socket

    const userName = userNameRef.current

    const startHeartbeat = () => {
      if (heartbeatRef.current) clearInterval(heartbeatRef.current)
      heartbeatRef.current = setInterval(() => {
        socket.emit('blocker:lock:heartbeat', { blockerId })
      }, HEARTBEAT_INTERVAL)
    }

    const stopHeartbeat = () => {
      if (heartbeatRef.current) {
        clearInterval(heartbeatRef.current)
        heartbeatRef.current = null
      }
    }

    socket.on('connect', () => {
      socket.emit(
        'blocker:lock:check',
        { blockerId },
        (res: { locked: boolean; lockedBy?: string }) => {
          if (res.locked) {
            setLockState({
              isLocked: true,
              lockedBy: res.lockedBy || 'Someone',
              isOwnLock: false,
              connection: 'connected',
            })
          } else {
            socket.emit(
              'blocker:lock:acquire',
              { blockerId, userName },
              (acqRes: { ok: boolean; lockedBy?: string }) => {
                if (acqRes.ok) {
                  setLockState({
                    isLocked: true,
                    lockedBy: userName,
                    isOwnLock: true,
                    connection: 'connected',
                  })
                  startHeartbeat()
                } else {
                  setLockState({
                    isLocked: true,
                    lockedBy: acqRes.lockedBy || 'Someone',
                    isOwnLock: false,
                    connection: 'connected',
                  })
                }
              },
            )
          }
        },
      )
    })

    socket.on('blocker:locked', ({ lockedBy }: { blockerId: string; lockedBy: string }) => {
      setLockState((prev) => ({ ...prev, isLocked: true, lockedBy, isOwnLock: false }))
    })

    socket.on('blocker:unlocked', () => {
      socket.emit(
        'blocker:lock:acquire',
        { blockerId, userName },
        (res: { ok: boolean; lockedBy?: string }) => {
          if (res.ok) {
            setLockState((prev) => ({
              ...prev,
              isLocked: true,
              lockedBy: userName,
              isOwnLock: true,
            }))
            startHeartbeat()
          } else {
            setLockState((prev) => ({
              ...prev,
              isLocked: true,
              lockedBy: res.lockedBy || 'Someone',
              isOwnLock: false,
            }))
          }
        },
      )
    })

    socket.on('connect_error', () => {
      stopHeartbeat()
      setLockState((prev) => ({ ...prev, connection: 'disconnected' }))
    })

    socket.on('disconnect', () => {
      stopHeartbeat()
      setLockState((prev) => ({ ...prev, connection: 'disconnected' }))
    })

    return () => {
      stopHeartbeat()
      socket.off('blocker:locked')
      socket.off('blocker:unlocked')
      socket.off('connect_error')
      socket.off('disconnect')
      socket.emit('blocker:lock:release', { blockerId })
      socket.disconnect()
      socketRef.current = null
    }
  }, [blockerId, accessToken, userId])

  return lockState
}
