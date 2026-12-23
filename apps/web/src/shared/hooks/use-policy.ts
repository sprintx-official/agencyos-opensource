import { useQuery } from '@tanstack/react-query'
import { DEFAULT_POLICY, type Policy } from '@agencyos/validation'
import type { PolicyDTO } from '@agencyos/types'
import { api } from '@/shared/lib/api'
import { useAuthStore } from '@/shared/lib/auth'
import { isTeamMember } from '@/shared/lib/role-access'

export const policyKey = ['policy'] as const

export function usePolicyQuery() {
  const role = useAuthStore((s) => s.user?.role)
  return useQuery({
    queryKey: policyKey,
    queryFn: async () => (await api.get<{ data: PolicyDTO<Policy> }>('/policy')).data.data,
    enabled: !!role && isTeamMember(role),
    staleTime: 60_000,
  })
}

/** Company rules in force now; the shipped defaults until they load. The API enforces them. */
export function usePolicy(): Policy {
  return usePolicyQuery().data?.values ?? DEFAULT_POLICY
}
