import { isTeamMember } from '@/shared/lib/role-access'
import { useAuthStore } from '@/shared/lib/auth'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/shared/lib/api'

export function useAllUsers<T>(options: { enabled?: boolean; staleTime?: number } = {}) {
  const role = useAuthStore((s) => s.user?.role)
  return useQuery({
    queryKey: ['users'],
    enabled: (options.enabled ?? true) && isTeamMember(role),
    staleTime: options.staleTime,
    queryFn: async (): Promise<T[]> => {
      const res = await api.get<{ data: T[] }>('/users')
      return res.data.data
    },
  })
}
