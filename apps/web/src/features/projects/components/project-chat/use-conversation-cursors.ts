import { useCallback, useEffect, useMemo } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { ChatCursorEvent } from '@agencyos/types'
import { api } from '@/shared/lib/api'
import { useChatSocket } from '@/shared/lib/chat-socket-singleton'
import { mergeCursor, type ConversationCursor } from './cursor-merge'
import type { ChatUser } from '@/shared/lib/chat-store-types'

interface CursorsResponse {
  members: string[]
  cursors: ConversationCursor[]
}

const key = (id: string) => ['conversation-cursors', id] as const

export function readersOf(
  seq: number | null | undefined,
  senderId: string | null,
  readSeqs: Map<string, number>,
  users: Map<string, ChatUser>,
): Array<{ userId: string; user: ChatUser }> {
  if (!seq) return []
  const out: Array<{ userId: string; user: ChatUser }> = []
  for (const [userId, readSeq] of readSeqs) {
    const user = users.get(userId)
    if (userId !== senderId && readSeq >= seq && user) out.push({ userId, user })
  }
  return out
}

export function useConversationCursors(conversationId: string | null | undefined) {
  const qc = useQueryClient()
  const { socket } = useChatSocket()
  const { data } = useQuery({
    queryKey: key(conversationId ?? ''),
    enabled: !!conversationId,
    queryFn: async () =>
      (await api.get<{ data: CursorsResponse }>(`/conversations/${conversationId}/cursors`)).data
        .data,
  })
  useEffect(() => {
    if (!socket || !conversationId) return
    const onCursor = (e: ChatCursorEvent) => {
      if (e.conversationId !== conversationId) return
      qc.setQueryData<CursorsResponse>(key(conversationId), (prev) => ({
        members: prev?.members ?? [],
        cursors: mergeCursor(prev?.cursors ?? [], e),
      }))
    }
    socket.on('chat:cursor', onCursor)
    return () => {
      socket.off('chat:cursor', onCursor)
    }
  }, [socket, conversationId, qc])
  const readSeqs = useMemo(
    () => new Map((data?.cursors ?? []).map((c) => [c.userId, c.readSeq])),
    [data],
  )
  const readSeqOf = useCallback((userId: string) => readSeqs.get(userId) ?? 0, [readSeqs])
  return { readSeqs, readSeqOf }
}
