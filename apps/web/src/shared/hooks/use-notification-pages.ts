import { useMemo } from 'react'
import { useInfiniteQuery } from '@tanstack/react-query'
import { api } from '@/shared/lib/api'
import type { ChatNotification } from '@/shared/lib/chat-store'

const NOTIFICATION_PAGE_SIZE = 20

export interface NotificationPageResponse {
  data: ChatNotification[]
  nextCursor: string | null
  unreadCount: number
}

type NotificationSection = 'unread' | 'earlier'

async function fetchNotificationPage(
  section: NotificationSection,
  cursor: string | null,
): Promise<NotificationPageResponse> {
  const params: { section: NotificationSection; limit: number; cursor?: string } = {
    section,
    limit: NOTIFICATION_PAGE_SIZE,
  }
  if (cursor) params.cursor = cursor
  const response = await api.get<NotificationPageResponse>('/notifications', { params })
  return response.data
}

export function useNotificationPages(open: boolean) {
  const unreadQuery = useInfiniteQuery({
    queryKey: ['notifications', 'unread'],
    queryFn: ({ pageParam }) => fetchNotificationPage('unread', pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    refetchInterval: 30_000,
  })
  const earlierQuery = useInfiniteQuery({
    queryKey: ['notifications', 'earlier'],
    queryFn: ({ pageParam }) => fetchNotificationPage('earlier', pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    enabled: open,
  })
  const unreadNotifications = useMemo(
    () => unreadQuery.data?.pages.flatMap((page) => page.data) ?? [],
    [unreadQuery.data],
  )
  const earlierNotifications = useMemo(
    () => earlierQuery.data?.pages.flatMap((page) => page.data) ?? [],
    [earlierQuery.data],
  )

  return {
    unread: {
      notifications: unreadNotifications,
      unreadCount: unreadQuery.data?.pages[0]?.unreadCount ?? 0,
      hasNextPage: unreadQuery.hasNextPage,
      isLoading: unreadQuery.isLoading,
      isError: unreadQuery.isError,
      isFetchingNextPage: unreadQuery.isFetchingNextPage,
      isFetchNextPageError: unreadQuery.isFetchNextPageError,
      fetchNextPage: unreadQuery.fetchNextPage,
      refetch: unreadQuery.refetch,
    },
    earlier: {
      notifications: earlierNotifications,
      hasNextPage: earlierQuery.hasNextPage,
      isLoading: earlierQuery.isLoading,
      isError: earlierQuery.isError,
      isFetchingNextPage: earlierQuery.isFetchingNextPage,
      isFetchNextPageError: earlierQuery.isFetchNextPageError,
      fetchNextPage: earlierQuery.fetchNextPage,
      refetch: earlierQuery.refetch,
    },
  }
}
