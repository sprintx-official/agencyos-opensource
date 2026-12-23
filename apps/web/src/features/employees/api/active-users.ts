import { useQuery } from '@tanstack/react-query'
import { api } from '@/shared/lib/api'

export const useActiveUsers = <T>(enabled = true) =>
  useQuery({
    queryKey: ['users', 'active'],
    queryFn: async () =>
      (await api.get('/users', { params: { status: 'ACTIVE' } })).data.data as T[],
    enabled,
  })
