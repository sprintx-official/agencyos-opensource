import type { VersionHistorySubject } from '@agencyos/types'
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  getVersionHistoryRevision,
  listVersionHistoryRevisions,
  restoreVersionHistoryRevision,
} from '../api/version-history-api'

export function versionHistoryQueryKey(subject: VersionHistorySubject) {
  return ['version-history', subject.kind, subject.id] as const
}

export function useVersionHistory(subject: VersionHistorySubject) {
  return useInfiniteQuery({
    queryKey: versionHistoryQueryKey(subject),
    queryFn: ({ pageParam }) => listVersionHistoryRevisions(subject, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  })
}

export function useVersionHistorySelection(
  subject: VersionHistorySubject,
  revisionId: string | null,
) {
  return useQuery({
    queryKey: [...versionHistoryQueryKey(subject), 'revision', revisionId],
    queryFn: () => getVersionHistoryRevision(subject, revisionId!),
    enabled: Boolean(revisionId),
  })
}

export function useRestoreVersionHistory(subject: VersionHistorySubject) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (revisionId: string) => restoreVersionHistoryRevision(subject, revisionId),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: versionHistoryQueryKey(subject) }),
        queryClient.invalidateQueries({
          queryKey: [subject.kind === 'DOCUMENT' ? 'doc' : 'task', subject.id],
        }),
        ...(subject.kind === 'DOCUMENT'
          ? [queryClient.invalidateQueries({ queryKey: ['docs'] })]
          : [queryClient.invalidateQueries({ queryKey: ['tasks'] })]),
      ])
    },
  })
}
