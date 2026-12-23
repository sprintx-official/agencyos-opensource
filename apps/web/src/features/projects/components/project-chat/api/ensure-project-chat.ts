import { useMutation } from '@tanstack/react-query'
import { api } from '@/shared/lib/api'

interface EnsureResult {
  id: string
}

export function useEnsureProjectChat() {
  return useMutation({
    mutationFn: async (projectId: string): Promise<EnsureResult> => {
      const res = await api.post<{ data: EnsureResult }>(`/projects/${projectId}/chat/ensure`)
      return res.data.data
    },
  })
}
