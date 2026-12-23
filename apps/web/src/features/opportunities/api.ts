import {
  useMutation,
  useQuery,
  type UseMutationOptions,
  type UseQueryOptions,
} from '@tanstack/react-query'
import type { AxiosResponse } from 'axios'
import type { LostReason, User } from '@agencyos/types'
import { api } from '@/shared/lib/api'
import type { OpportunityInfo, OpportunityPage } from './types'
import type { AccountOption } from './components/opportunity-table/column-types'

type MutationOpts<TData, TVars> = Omit<UseMutationOptions<TData, Error, TVars>, 'mutationFn'>
type QueryOpts<TData> = Omit<UseQueryOptions<TData>, 'queryFn'>
type Res = AxiosResponse

export interface OpportunityStatusVars {
  id: string
  status: string
  lostReason?: LostReason | null
  lostNote?: string | null
}

export interface AccountContactOption {
  id: string
  name: string
}

export function useAssignableUsers() {
  return useQuery<User[]>({
    queryKey: ['users', 'assignable'],
    queryFn: async () => {
      const res = await api.get('/users', {
        params: { role: ['BD', 'BD_MANAGER', 'OWNER'] },
        paramsSerializer: { indexes: null },
      })
      return res.data.data
    },
  })
}

export function useAccountOptions() {
  return useQuery<AccountOption[]>({
    queryKey: ['accounts', 'options'],
    queryFn: async () => {
      const res = await api.get('/accounts/options')
      return res.data.data
    },
    staleTime: 5 * 60 * 1000,
  })
}

export function useInboxCount() {
  return useQuery<OpportunityPage>({
    queryKey: ['opportunities-inbox-count'],
    queryFn: async () => {
      const res = await api.get('/opportunities', { params: { status: 'INBOX', limit: '1' } })
      return res.data
    },
  })
}

export function useOpportunityQuery(id: string | null | undefined) {
  return useQuery<OpportunityInfo>({
    queryKey: ['opportunities', id],
    queryFn: async () => (await api.get(`/opportunities/${id}`)).data.data,
    enabled: !!id,
  })
}

export function useOpportunityPageQuery(
  key: readonly unknown[],
  params: Record<string, string>,
  options?: Pick<QueryOpts<OpportunityPage>, 'placeholderData'>,
) {
  return useQuery<OpportunityPage>({
    queryKey: key,
    queryFn: async () => (await api.get('/opportunities', { params })).data,
    ...options,
  })
}

export function useUpdateOpportunity(
  options?: MutationOpts<Res, { id: string; data: Record<string, unknown> }>,
) {
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Record<string, unknown> }) =>
      api.put(`/opportunities/${id}`, data),
    ...options,
  })
}

export function useUpdateOpportunityStatus(options?: MutationOpts<Res, OpportunityStatusVars>) {
  return useMutation({
    mutationFn: ({ id, status, lostReason, lostNote }: OpportunityStatusVars) =>
      api.patch(`/opportunities/${id}/status`, { status, lostReason, lostNote }),
    ...options,
  })
}

export function useDeleteOpportunity(options?: MutationOpts<Res, string>) {
  return useMutation({
    mutationFn: (id: string) => api.delete(`/opportunities/${id}`),
    ...options,
  })
}

export function useAccountContacts(
  accountId: string | null | undefined,
  options: { enabled: boolean; staleTime?: number },
) {
  return useQuery({
    queryKey: ['account-contacts', accountId],
    queryFn: async () => {
      if (!accountId) return []
      const res = await api.get(`/accounts/${accountId}`)
      return (res.data.data?.contacts ?? []) as AccountContactOption[]
    },
    ...options,
  })
}

export function useLinkOpportunityContact<TVars>(
  opportunityId: string,
  toContactId: (vars: TVars) => string | null,
  options?: MutationOpts<AxiosResponse<{ data: OpportunityInfo }>, TVars>,
) {
  return useMutation({
    mutationFn: (vars: TVars) =>
      api.patch<{ data: OpportunityInfo }>(`/opportunities/${opportunityId}/contact`, {
        accountContactId: toContactId(vars),
      }),
    ...options,
  })
}

export function useCreateAccountForOpportunity(
  opportunityId: string,
  buildPayload: () => Record<string, unknown>,
  options?: MutationOpts<unknown, void>,
) {
  return useMutation({
    mutationFn: async () => {
      const { data: account } = await api.post('/accounts', buildPayload())
      const newAccountId = account?.id ?? account?.data?.id
      await api.patch(`/opportunities/${opportunityId}`, { accountId: newAccountId })
      return account
    },
    ...options,
  })
}
