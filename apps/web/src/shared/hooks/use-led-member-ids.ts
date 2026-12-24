import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/shared/lib/api'
import type { TeamInfo } from '@agencyos/types'

// User-ids of every member on a team the current user leads.
// Shares the query key with useMyLeadTeams so the request dedupes.
export function useLedMemberIds(): Set<string> {
  const { data } = useQuery<TeamInfo[]>({
    queryKey: ['team-lead-dashboard', 'my-teams'],
    queryFn: async () => {
      const res = await api.get('/team-lead-dashboard/my-teams')
      return res.data.data
    },
  })

  return useMemo(() => {
    const ids = new Set<string>()
    for (const team of data ?? []) {
      for (const member of team.members ?? []) ids.add(member.id)
    }
    return ids
  }, [data])
}
