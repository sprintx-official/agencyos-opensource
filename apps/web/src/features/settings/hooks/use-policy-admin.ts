import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Policy, PolicyUpdateInput } from '@agencyos/validation'
import type { PolicyDTO, PolicyHistoryDTO } from '@agencyos/types'
import { api } from '@/shared/lib/api'
import { policyKey } from '@/shared/hooks/use-policy'

const historyKey = [...policyKey, 'history'] as const

export function usePolicyHistory() {
  return useQuery({
    queryKey: historyKey,
    queryFn: async () => (await api.get<{ data: PolicyHistoryDTO[] }>('/policy/history')).data.data,
  })
}

export function useUpdatePolicy() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: PolicyUpdateInput) =>
      (await api.patch<{ data: PolicyDTO<Policy> }>('/policy', input)).data.data,
    // Balances, attendance totals and shift labels are all derived from these rules.
    onSuccess: () => queryClient.invalidateQueries(),
  })
}

export function useCancelPolicyChange() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/policy/history/${id}`)
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: policyKey }),
  })
}
