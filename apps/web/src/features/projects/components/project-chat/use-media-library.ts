import { useInfiniteQuery } from '@tanstack/react-query'
import { api } from '@/shared/lib/api'
import type { MediaListResponse, MediaScope, MediaTab } from '@agencyos/types'

type Cursor = MediaListResponse['nextCursor']

export function useMediaLibrary(scope: MediaScope, tab: MediaTab) {
  return useInfiniteQuery<
    MediaListResponse,
    Error,
    { pages: MediaListResponse[] },
    [string, string, MediaTab],
    Cursor
  >({
    queryKey: ['conversation-media', scope.conversationId, tab],
    initialPageParam: undefined,
    getNextPageParam: (last) => (last.hasMore ? last.nextCursor : undefined),
    enabled: Boolean(scope.conversationId),
    queryFn: async ({ pageParam }) => {
      const params = new URLSearchParams({ type: tab, limit: '50' })
      if (pageParam) {
        params.set('cursor', pageParam.sentAt)
        params.set('cursorId', pageParam.id)
      }
      const res = await api.get<MediaListResponse>(
        `/conversations/${scope.conversationId}/media?${params.toString()}`,
      )
      return res.data
    },
  })
}
