import { useQuery } from '@tanstack/react-query'
import { api } from '@/shared/lib/api'

interface AssigneeUser {
  id: string
  firstName: string
  lastName: string
  avatarUrl: string | null
}

interface UsersResponse {
  data: Array<{
    id: string
    firstName: string
    lastName: string
    avatarUrl: string | null
    role: string
    status: string
  }>
}

async function fetchUsersByRole(role: 'OWNER' | 'BD' | 'BD_MANAGER'): Promise<AssigneeUser[]> {
  const res = await api.get<UsersResponse>('/users', {
    params: { role, status: 'ACTIVE' },
  })
  return res.data.data.map((u) => ({
    id: u.id,
    firstName: u.firstName,
    lastName: u.lastName,
    avatarUrl: u.avatarUrl,
  }))
}

export function useAssignableUsers() {
  return useQuery<AssigneeUser[]>({
    queryKey: ['briefs-assignable-users'],
    queryFn: async () => {
      const [owners, bds, managers] = await Promise.all([
        fetchUsersByRole('OWNER'),
        fetchUsersByRole('BD'),
        fetchUsersByRole('BD_MANAGER'),
      ])
      return [...owners, ...bds, ...managers].sort((a, b) =>
        `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`),
      )
    },
    staleTime: 5 * 60 * 1000,
  })
}
