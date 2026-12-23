import { useQuery, useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { docsApi } from '../api/docs-api'

const DOCS_PAGE_SIZE = 50

export function useDocsList(filters?: Record<string, string | boolean | undefined>) {
  return useQuery({
    queryKey: ['docs', filters],
    queryFn: () => docsApi.list(filters),
  })
}

export function useDocsInfiniteList(filters?: Record<string, string | boolean | undefined>) {
  return useInfiniteQuery({
    queryKey: ['docs', filters, 'infinite'],
    queryFn: ({ pageParam }) =>
      docsApi.listPage({ ...filters, take: DOCS_PAGE_SIZE, skip: pageParam }),
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => {
      const loaded = allPages.reduce((sum, page) => sum + page.data.length, 0)
      return loaded < lastPage.meta.total ? loaded : undefined
    },
  })
}

export function useDoc(docId: string | null) {
  return useQuery({
    queryKey: ['docs', docId],
    queryFn: () => docsApi.get(docId!),
    enabled: !!docId,
  })
}

export function useCreateDoc() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: docsApi.create,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['docs'] }),
    onError: () => toast.error('Failed to create doc'),
  })
}

export function useUpdateDoc() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ docId, data }: { docId: string; data: Record<string, unknown> }) =>
      docsApi.update(docId, data),
    onSuccess: (updatedDoc, { docId, data }) => {
      // Non-link updates seed the single-doc cache directly so the editor doesn't refetch mid-typing.
      const isLinkChange = 'projectId' in data || 'accountId' in data
      if (isLinkChange) {
        qc.invalidateQueries({ queryKey: ['docs'] })
      } else {
        qc.setQueryData(['docs', docId], updatedDoc)
        qc.invalidateQueries({
          queryKey: ['docs'],
          predicate: (query) => typeof query.queryKey[1] !== 'string',
        })
        if (updatedDoc?.parentId) {
          qc.invalidateQueries({ queryKey: ['docs', updatedDoc.parentId, 'children'] })
        }
      }
    },
  })
}

export function useDeleteDoc() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: docsApi.delete,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['docs'] })
      toast.success('Doc deleted')
    },
    onError: () => toast.error('Failed to delete doc'),
  })
}
