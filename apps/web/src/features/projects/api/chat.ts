import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/shared/lib/api'
import { useChatStore } from '@/shared/lib/chat-store'
import type { ChatMessage } from '@/shared/lib/chat-store'

export interface AttachedFile {
  fileId: string
  fileName: string
  fileSize: number
  mimeType: string
}

interface MediaAttachBody {
  id: string
  title: string
  url: string
  width: number
  height: number
}

export function useAttachSticker() {
  return useMutation({
    mutationFn: async (body: MediaAttachBody) => {
      const res = await api.post('/stickers/attach', body)
      return res.data.data as AttachedFile
    },
  })
}

export function useAttachGif() {
  return useMutation({
    mutationFn: async (body: MediaAttachBody) => {
      const res = await api.post('/gifs/attach', body)
      return res.data.data as AttachedFile
    },
  })
}

export function useRequestDocAccess(docId: string) {
  return useMutation({
    mutationFn: async (messageId: string) => {
      await api.post(`/docs/${docId}/access-requests`, { messageId })
    },
  })
}

export function useChatSearch(searchUrl: string | null) {
  return useMutation({
    mutationFn: async (q: string) => {
      const res = await api.get(searchUrl!, { params: { q } })
      return res.data.data as ChatMessage[]
    },
  })
}

interface ThreadResponse {
  data: unknown[]
  firstUnreadReplyId?: string | null
}

export function useThread(scopeId: string, parentMessageId: string, threadUrl: string | null) {
  const queryClient = useQueryClient()
  return useQuery<ThreadResponse>({
    queryKey: ['thread', scopeId, parentMessageId],
    queryFn: async () => {
      if (!threadUrl) return { data: [] }
      const res = await api.get(threadUrl)
      const store = useChatStore.getState()
      store.setThreadMessages(parentMessageId, res.data.data)
      store.clearThreadUnread(parentMessageId)
      await queryClient.invalidateQueries({ queryKey: ['unread-threads', scopeId] })
      return res.data
    },
    enabled: !!threadUrl,
  })
}
