import { useMutation, useQuery, type UseMutationOptions } from '@tanstack/react-query'
import type { Account } from '@agencyos/types'
import type { MeetingInfo } from '@/features/meetings/types'
import { api } from '@/shared/lib/api'

export function useWorkspaceAccount(accountId: string | undefined) {
  return useQuery<Account>({
    queryKey: ['accounts', accountId],
    enabled: !!accountId,
    queryFn: async () => (await api.get(`/accounts/${accountId}`)).data.data,
  })
}

export function useDeleteWorkspaceAccount(
  accountId: string | undefined,
  options?: Omit<UseMutationOptions<void, Error, void>, 'mutationFn'>,
) {
  return useMutation({
    mutationFn: async () => {
      await api.delete(`/accounts/${accountId}`)
    },
    ...options,
  })
}

export function useAccountMeetings(accountId: string) {
  return useQuery<MeetingInfo[]>({
    queryKey: ['account-workspace', 'meetings', accountId],
    queryFn: async () => {
      const res = await api.get('/meetings', { params: { accountId, limit: 100 } })
      return res.data.data as MeetingInfo[]
    },
  })
}
