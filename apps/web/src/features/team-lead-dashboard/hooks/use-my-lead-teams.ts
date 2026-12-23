import { useQuery } from '@tanstack/react-query'
import { api } from '@/shared/lib/api'
import type { TeamInfo } from '@agencyos/types'

export function useMyLeadTeams(enabled = true) {
  return useQuery<TeamInfo[]>({
    queryKey: ['team-lead-dashboard', 'my-teams'],
    enabled,
    queryFn: async () => {
      const res = await api.get('/team-lead-dashboard/my-teams')
      return res.data.data
    },
  })
}
