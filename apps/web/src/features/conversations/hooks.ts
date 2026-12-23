import { useAllUsers } from '@/shared/hooks/use-all-users'
import { useMemo } from 'react'
import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query'
import { api } from '@/shared/lib/api'
import type { ConversationFilter } from './components/sidebar-filter-pills'
import type { ConversationInfo } from './types'

type ConversationScope = 'internal' | 'imported'

type ServerConversationFilter = 'unread' | 'pinned'

export interface ScopePagination {
  hasMore: boolean
  isFetching: boolean
  onLoadMore: () => void
}

interface ConversationPage {
  data: ConversationInfo[]
  pagination: { page: number; limit: number; total: number; totalPages: number }
}

interface UseConversationScopeOptions {
  search?: string
  platform?: string
  filter?: ServerConversationFilter
  enabled?: boolean
}

export function useConversationScope(
  scope: ConversationScope,
  { search, platform, filter, enabled = true }: UseConversationScopeOptions = {},
) {
  const query = useInfiniteQuery<ConversationPage>({
    queryKey: [
      'conversations',
      scope,
      { search: search ?? '', platform: platform ?? '', filter: filter ?? '' },
    ],
    queryFn: async ({ pageParam }) => {
      const params: Record<string, string | number> = { scope, page: pageParam as number }
      if (search) params.search = search
      if (platform) params.platform = platform
      if (filter) params.filter = filter
      const res = await api.get('/import/conversations', { params })
      return res.data as ConversationPage
    },
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.pagination.page < last.pagination.totalPages ? last.pagination.page + 1 : undefined,
    placeholderData: keepPreviousData,
    enabled,
  })

  const items = useMemo<ConversationInfo[]>(() => {
    const seen = new Set<string>()
    const out: ConversationInfo[] = []
    for (const p of query.data?.pages ?? []) {
      for (const c of p.data) {
        if (seen.has(c.id)) continue
        seen.add(c.id)
        out.push(c)
      }
    }
    return out
  }, [query.data])

  return {
    items,
    total: query.data?.pages[0]?.pagination.total ?? 0,
    isLoading: query.isLoading && enabled,
    isPlaceholderData: query.isPlaceholderData,
    hasNextPage: !!query.hasNextPage,
    isFetchingNextPage: query.isFetchingNextPage,
    fetchNextPage: query.fetchNextPage,
  }
}

interface SidebarScopes {
  conversations: ConversationInfo[]
  isLoading: boolean
  isRefetchingList: boolean
  pagination: ScopePagination
}

export function useSidebarScopes(opts: {
  searchQuery: string
  filter: ConversationFilter
}): SidebarScopes {
  const { searchQuery, filter } = opts
  const serverFilter: ServerConversationFilter | undefined =
    filter === 'unread' || filter === 'pinned' ? filter : undefined

  const internal = useConversationScope('internal', { search: searchQuery, filter: serverFilter })

  return {
    conversations: internal.items,
    isLoading: internal.isLoading,
    isRefetchingList: internal.isPlaceholderData,
    pagination: {
      hasMore: filter !== 'mentions' && internal.hasNextPage,
      isFetching: internal.isFetchingNextPage,
      onLoadMore: internal.fetchNextPage,
    },
  }
}

export interface DmPickerUser {
  id: string
  firstName: string
  lastName: string
  avatarUrl: string | null
  role?: string | null
}

export function useDmPickerUsers(enabled: boolean) {
  return useAllUsers<DmPickerUser>({ enabled })
}
