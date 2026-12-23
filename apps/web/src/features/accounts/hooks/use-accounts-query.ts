import { useQuery } from '@tanstack/react-query'
import { api } from '@/shared/lib/api'
import type { Account } from '@agencyos/types'

interface AccountsQueryArgs {
  encodedFilters: string
  search?: string
  // Kanban forces non-terminal statuses over user filters; sent as `status=PROSPECT,...`.
  pipelineStatus?: string[]
  sort?: string
  order?: 'asc' | 'desc'
  page?: number
  limit?: number
}

export interface PaginationInfo {
  page: number
  limit: number
  total: number
  totalPages: number
}

export function useAccountsQuery(args: AccountsQueryArgs, enabled = true) {
  return useQuery<{ accounts: Account[]; pagination: PaginationInfo }>({
    queryKey: ['accounts', args],
    enabled,
    queryFn: async () => {
      const params = new URLSearchParams()
      if (args.encodedFilters) params.set('f', args.encodedFilters)
      if (args.search) params.set('search', args.search)
      if (args.pipelineStatus?.length) params.set('status', args.pipelineStatus.join(','))
      if (args.sort) params.set('sort', args.sort)
      if (args.order) params.set('order', args.order)
      params.set('page', String(args.page || 1))
      params.set('limit', String(args.limit || 50))

      const res = await api.get(`/accounts?${params.toString()}`)
      return {
        accounts: res.data.data as Account[],
        pagination: res.data.pagination as PaginationInfo,
      }
    },
  })
}
