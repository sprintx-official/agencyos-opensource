import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { GitHubConnectionResponse } from '@agencyos/types'
import { toast } from 'sonner'
import { api, extractErrorMessage } from '@/shared/lib/api'

const connectionKey = ['github-connection'] as const

export function useGitHubConnection() {
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: connectionKey,
    queryFn: async () => {
      const response = await api.get('/github/connection')
      return response.data.data as GitHubConnectionResponse
    },
  })
  const connect = useMutation({
    mutationFn: async () => {
      const response = await api.post('/github/connection/authorize')
      return response.data.data as { authorizationUrl: string }
    },
    onSuccess: ({ authorizationUrl }) => window.location.assign(authorizationUrl),
    onError: (error) => toast.error(extractErrorMessage(error, 'Could not connect GitHub')),
  })
  const disconnect = useMutation({
    mutationFn: () => api.delete('/github/connection'),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: connectionKey })
      toast.success('GitHub account disconnected')
    },
    onError: (error) => toast.error(extractErrorMessage(error, 'Could not disconnect GitHub')),
  })
  return { ...query, connect, disconnect }
}
