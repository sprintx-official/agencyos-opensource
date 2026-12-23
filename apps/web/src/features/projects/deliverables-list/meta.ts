import { useQuery } from '@tanstack/react-query'
import { api } from '@/shared/lib/api'
import type { Project, User } from '@agencyos/types'

export interface ProjectOption {
  id: string
  name: string
}

export function useProjectOptions() {
  return useQuery<ProjectOption[]>({
    queryKey: ['projects', 'options'],
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const res = await api.get('/projects')
      return (res.data.data as Project[]).map((p) => ({ id: p.id, name: p.name }))
    },
  })
}

// Users who can be assigned a deliverable: builders do the work, BD/owners
// occasionally hold them.
export function useAssignableUsers() {
  return useQuery<User[]>({
    queryKey: ['users', 'deliverable-assignable'],
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const res = await api.get('/users', {
        params: { role: ['OWNER', 'BD', 'BD_MANAGER', 'BD_INTERN', 'BUILDER'] },
        paramsSerializer: { indexes: null },
      })
      return res.data.data as User[]
    },
  })
}
