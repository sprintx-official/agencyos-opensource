import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { api } from '@/shared/lib/api'

export interface ActivityEntry {
  id: string
  userId: string
  action: string
  entityType: string
  entityId: string
  description: string
  metadata: unknown
  createdAt: string
  user?: { id: string; firstName: string; lastName: string; avatarUrl?: string | null } | null
}

interface ActivityResponse {
  data: ActivityEntry[]
  pagination: { page: number; limit: number; total: number; totalPages: number }
}

export interface TeamUser {
  id: string
  firstName: string
  lastName: string
  role: string
}

export interface ActivityFilters {
  entityType: string
  userId: string
  startDate: string
  endDate: string
}

const PAGE_SIZE = 30

export function useActivityUsers(enabled: boolean) {
  return useQuery<TeamUser[]>({
    queryKey: ['users'],
    queryFn: async () => {
      const res = await api.get('/users')
      const payload = res.data.data || res.data
      return Array.isArray(payload) ? payload : (payload?.data ?? [])
    },
    enabled,
  })
}

export function useActivityFeed(filters: ActivityFilters) {
  return useInfiniteQuery<ActivityResponse>({
    queryKey: ['activity', filters.entityType, filters.userId, filters.startDate, filters.endDate],
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      const params: Record<string, string | number> = {
        page: pageParam as number,
        limit: PAGE_SIZE,
      }
      if (filters.entityType !== 'ALL') params.entityType = filters.entityType
      if (filters.userId) params.userId = filters.userId
      if (filters.startDate) params.startDate = filters.startDate
      if (filters.endDate) params.endDate = filters.endDate
      const res = await api.get('/activity', { params })
      return res.data
    },
    getNextPageParam: (lastPage) =>
      lastPage.pagination.page < lastPage.pagination.totalPages
        ? lastPage.pagination.page + 1
        : undefined,
  })
}
