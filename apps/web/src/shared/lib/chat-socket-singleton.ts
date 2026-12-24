import { io, Socket } from 'socket.io-client'
import { useEffect, useState } from 'react'
import { useAuthStore } from './auth'
import { SOCKET_URL, refreshAccessToken } from './api'

type ChatConnectionStatus = 'connecting' | 'connected' | 'disconnected' | 'error'

interface ChatSocketState {
  socket: Socket | null
  status: ChatConnectionStatus
}

const AUTH_REJECTIONS = new Set(['Invalid token', 'Authentication required'])

let socketRef: Socket | null = null
let authRetryUsed = false
const listeners = new Set<(state: ChatSocketState) => void>()
let currentState: ChatSocketState = { socket: null, status: 'disconnected' }

function setState(next: Partial<ChatSocketState>) {
  currentState = { ...currentState, ...next }
  listeners.forEach((l) => l(currentState))
}

function ensureConnected(token: string) {
  if (socketRef) {
    if (!socketRef.connected) socketRef.connect()
    return socketRef
  }
  setState({ status: 'connecting' })
  const s = io(SOCKET_URL, {
    auth: (cb) => cb({ token: useAuthStore.getState().accessToken ?? token }),
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
    timeout: 10000,
  })
  s.on('connect', () => {
    authRetryUsed = false
    setState({ socket: s, status: 'connected' })
  })
  // The server changed what this account may open, so start again with nothing cached.
  s.on('access:changed', () => window.location.reload())
  s.on('disconnect', (reason) => {
    setState({ status: 'disconnected' })
    if (reason === 'io server disconnect') s.connect()
  })
  s.on('connect_error', (err) => {
    setState({ status: 'error' })
    if (!AUTH_REJECTIONS.has(err.message) || authRetryUsed) return
    authRetryUsed = true
    refreshAccessToken()
      .then(() => s.connect())
      .catch((refreshErr: unknown) => console.warn('chat socket auth refresh failed', refreshErr))
  })
  s.io.on('reconnect_attempt', () => setState({ status: 'connecting' }))
  s.io.on('reconnect', () => setState({ socket: s, status: 'connected' }))
  socketRef = s
  window.addEventListener('offline', handleBrowserOffline)
  window.addEventListener('online', handleBrowserOnline)
  setState({ socket: s })
  return s
}

function handleBrowserOffline() {
  socketRef?.io.engine?.close()
}

function handleBrowserOnline() {
  if (!socketRef || socketRef.connected) return
  socketRef.disconnect()
  socketRef.connect()
}

export function getChatSocket(): Socket | null {
  return currentState.socket
}

function teardown() {
  if (socketRef) {
    socketRef.disconnect()
    socketRef = null
  }
  window.removeEventListener('offline', handleBrowserOffline)
  window.removeEventListener('online', handleBrowserOnline)
  authRetryUsed = false
  setState({ socket: null, status: 'disconnected' })
}

export function useChatSocket(): ChatSocketState {
  const accessToken = useAuthStore((s) => s.accessToken)
  const [state, setLocalState] = useState<ChatSocketState>(currentState)

  useEffect(() => {
    listeners.add(setLocalState)
    setLocalState(currentState)
    return () => {
      listeners.delete(setLocalState)
    }
  }, [])

  useEffect(() => {
    if (accessToken) {
      ensureConnected(accessToken)
    } else {
      teardown()
    }
  }, [accessToken])

  return state
}
