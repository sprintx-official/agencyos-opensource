import { useQuery } from '@tanstack/react-query'
import { docsApi } from '../api/docs-api'

export function useDocChildren(docId: string | null) {
  return useQuery({
    queryKey: ['docs', docId, 'children'],
    queryFn: () => docsApi.getChildren(docId!),
    enabled: !!docId,
    staleTime: 30_000,
  })
}

export function useDocBreadcrumbs(docId: string | null) {
  return useQuery({
    queryKey: ['docs', docId, 'breadcrumbs'],
    queryFn: () => docsApi.getBreadcrumbs(docId!),
    enabled: !!docId,
  })
}
