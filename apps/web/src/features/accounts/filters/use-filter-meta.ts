import { customRoleAllows } from '@/shared/lib/access'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/shared/lib/api'
import type { AccountTagInfo, SalesChannel, User } from '@agencyos/types'

export function useTagsMeta(enabled = true) {
  return useQuery<AccountTagInfo[]>({
    queryKey: ['tags'],
    queryFn: async () => {
      const res = await api.get('/accounts/meta/tags')
      return res.data.data
    },
    enabled,
  })
}

export function useCountriesMeta() {
  return useQuery<string[]>({
    queryKey: ['accounts', 'meta', 'countries'],
    queryFn: async () => {
      const res = await api.get('/accounts/meta/countries')
      return res.data.data
    },
    staleTime: 5 * 60 * 1000,
  })
}

export function useOwnerOptions() {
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

export function useSalesChannels() {
  return useQuery<SalesChannel[]>({
    queryKey: ['sales-channels', 'select-options'],
    enabled: customRoleAllows('/sales-channels'),
    queryFn: async () => {
      const res = await api.get('/sales-channels', { params: { limit: 200 } })
      return res.data.data ?? res.data
    },
    staleTime: 5 * 60 * 1000,
  })
}
