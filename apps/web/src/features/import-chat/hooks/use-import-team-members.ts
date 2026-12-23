import { useQuery } from '@tanstack/react-query'
import { api } from '@/shared/lib/api'
import { sortImportUsers } from '../import-user-options'
import type { TeamMemberOption } from '../types'

export function useImportTeamMembers() {
  return useQuery<TeamMemberOption[]>({
    queryKey: ['import-chat', 'users', 'all-statuses'],
    queryFn: async () => {
      const response = await api.get('/users')
      return response.data.data
    },
    select: sortImportUsers,
    staleTime: 5 * 60 * 1000,
  })
}
