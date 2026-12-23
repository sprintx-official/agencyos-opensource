import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/shared/lib/api'

interface DmMember {
  userId: string
  user: { id: string; firstName: string; lastName: string; avatarUrl: string | null }
}

interface Dm {
  id: string
  type: 'DIRECT'
  createdAt: string
  updatedAt: string
  members: DmMember[]
}

export function useFindOrCreateDm() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (otherUserId: string): Promise<Dm> => {
      const res = await api.post<{ data: Dm }>(`/dms/with/${otherUserId}`)
      return res.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['conversations'] })
    },
  })
}

export function useDm(id: string | null) {
  return useQuery({
    queryKey: ['dm', id],
    enabled: !!id,
    queryFn: async (): Promise<Dm> => {
      const res = await api.get<{ data: Dm }>(`/dms/${id}`)
      return res.data.data
    },
  })
}
