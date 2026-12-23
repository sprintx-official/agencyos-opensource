import { useCallback, useEffect, useRef } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../lib/api'

const DEBOUNCE_MS = 2000

async function markRead(conversationId: string): Promise<void> {
  await api.patch(`/notifications/conversations/${conversationId}/read`)
}

export function useConversationRead(conversationId: string | null) {
  const queryClient = useQueryClient()
  const mutateRef = useRef<(id: string) => void>(() => {})
  const lastInvalidatedAtRef = useRef(0)
  const mutation = useMutation({
    mutationFn: markRead,
    onSuccess: () => {
      // Throttled: scroll-driven trigger() fires repeatedly
      const now = Date.now()
      if (now - lastInvalidatedAtRef.current < 1000) return
      lastInvalidatedAtRef.current = now
      queryClient.invalidateQueries({ queryKey: ['conversations'] })
      queryClient.invalidateQueries({ queryKey: ['projects'] })
      queryClient.invalidateQueries({ queryKey: ['notifications'] })
    },
    onError: (err) => {
      // Best-effort; no toast, 500s are transient while offline
      console.warn('conversation read cursor failed', err)
    },
  })
  mutateRef.current = mutation.mutate

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pendingIdRef = useRef<string | null>(null)
  const firedForRef = useRef<string | null>(null)

  const flush = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
    const id = pendingIdRef.current
    if (id) {
      pendingIdRef.current = null
      mutateRef.current(id)
    }
  }, [])

  // Mark read immediately on open; later scroll-driven triggers are debounced
  useEffect(() => {
    if (pendingIdRef.current && pendingIdRef.current !== conversationId) {
      flush()
    }
    if (conversationId && firedForRef.current !== conversationId) {
      firedForRef.current = conversationId
      mutateRef.current(conversationId)
    }
    return () => {
      flush()
    }
  }, [conversationId, flush])

  const conversationIdRef = useRef(conversationId)
  conversationIdRef.current = conversationId
  const trigger = useCallback(() => {
    const id = conversationIdRef.current
    if (!id) return
    pendingIdRef.current = id
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => {
      const next = pendingIdRef.current
      pendingIdRef.current = null
      timerRef.current = null
      if (next) mutateRef.current(next)
    }, DEBOUNCE_MS)
  }, [])

  return { trigger, flush }
}
