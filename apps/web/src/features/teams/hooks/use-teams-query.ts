import { isTeamMember } from '@/shared/lib/role-access'
import { useAuthStore } from '@/shared/lib/auth'
import { useAllUsers } from '@/shared/hooks/use-all-users'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/shared/lib/api'
import type { TeamInfo, User } from '@agencyos/types'

export function useTeamsQuery(enabled = true) {
  const role = useAuthStore((s) => s.user?.role)
  return useQuery<TeamInfo[]>({
    queryKey: ['teams'],
    enabled: enabled && isTeamMember(role),
    queryFn: async () => {
      const res = await api.get('/teams')
      return res.data.data
    },
  })
}

export function useTeamUsers() {
  return useAllUsers<User>()
}
