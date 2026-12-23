import { useQuery } from '@tanstack/react-query'
import { api } from '@/shared/lib/api'
import type { ConversationInfo } from '@/features/conversations/types'
import type { FileInfo } from '@agencyos/types'

export function useProjectFiles(projectId: string, limit: number) {
  return useQuery<{ data: FileInfo[] }>({
    queryKey: ['files', { projectId, limit }],
    queryFn: async () => {
      const res = await api.get('/files', { params: { projectId, limit } })
      return res.data
    },
  })
}

export function useProjectConversations(projectId: string, limit: number) {
  return useQuery<ConversationInfo[]>({
    queryKey: ['conversations', { projectId }],
    queryFn: async () => {
      const res = await api.get('/import/conversations', { params: { projectId, limit } })
      return res.data.data
    },
  })
}
