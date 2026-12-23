import { useMemo } from 'react'
import { useInfiniteQuery } from '@tanstack/react-query'
import { api } from '@/shared/lib/api'
import { encodeFilters } from '@/shared/components/filter'
import { ownerScopeCondition, type AccountOwnerScope } from '../account-owner-scope'
import type { Account } from '@agencyos/types'

export type SidebarAccount = Account & { hasUnread?: boolean }

const PAGE_SIZE = 30

interface AccountPage {
  accounts: SidebarAccount[]
  pagination: { page: number; limit: number; total: number; totalPages: number }
}

export function useAccountSidebar(search: string, owner: AccountOwnerScope) {
  const query = useInfiniteQuery<AccountPage>({
    queryKey: ['accounts', 'workspace-sidebar', search, owner],
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      const params = new URLSearchParams({
        sort: 'lastActivityAt',
        order: 'desc',
        withUnread: '1',
        page: String(pageParam),
        limit: String(PAGE_SIZE),
      })
      if (search) params.set('search', search)
      const ownerCondition = ownerScopeCondition(owner)
      if (ownerCondition) params.set('f', encodeFilters([ownerCondition]))
      const res = await api.get(`/accounts?${params.toString()}`)
      return { accounts: res.data.data, pagination: res.data.pagination }
    },
    getNextPageParam: (last) =>
      last.pagination.page < last.pagination.totalPages ? last.pagination.page + 1 : undefined,
  })

  const accounts = useMemo(
    () => query.data?.pages.flatMap((page) => page.accounts) ?? [],
    [query.data],
  )

  return {
    accounts,
    total: query.data?.pages[0]?.pagination.total ?? 0,
    isLoading: query.isLoading,
    hasMore: query.hasNextPage,
    isFetchingMore: query.isFetchingNextPage,
    loadMore: () => query.fetchNextPage(),
  }
}
