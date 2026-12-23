import { useQuery } from '@tanstack/react-query'
import { api } from '@/shared/lib/api'
import type { PickableUser } from '@/shared/components/checklist/types'

export function useActiveUsers() {
  return useQuery<PickableUser[]>({
    queryKey: ['users', 'active'],
    queryFn: async () => (await api.get('/users', { params: { status: 'ACTIVE' } })).data.data,
    staleTime: 60_000,
  })
}
