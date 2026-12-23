import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { docsApi } from '../api/docs-api'

export function useDocTags({ enabled = true }: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: ['doc-tags'],
    enabled,
    queryFn: docsApi.listTags,
  })
}

export function useCreateDocTag() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: docsApi.createTag,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['doc-tags'] })
      toast.success('Tag created')
    },
    onError: () => toast.error('Failed to create tag'),
  })
}

export function useUpdateDocTag() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      tagId,
      data,
    }: {
      tagId: string
      data: { name?: string; color?: string | null }
    }) => docsApi.updateTag(tagId, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['doc-tags'] })
      qc.invalidateQueries({ queryKey: ['docs'] })
    },
    onError: () => toast.error('Failed to update tag'),
  })
}

export function useDeleteDocTag() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: docsApi.deleteTag,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['doc-tags'] })
      qc.invalidateQueries({ queryKey: ['docs'] })
      toast.success('Tag deleted')
    },
    onError: () => toast.error('Failed to delete tag'),
  })
}

export function useAssignDocTag() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ docId, tagId }: { docId: string; tagId: string }) =>
      docsApi.assignTag(docId, tagId),
    onSuccess: (_, { docId }) => {
      qc.invalidateQueries({ queryKey: ['docs'] })
      qc.invalidateQueries({ queryKey: ['docs', docId] })
    },
    onError: () => toast.error('Failed to assign tag'),
  })
}

export function useRemoveDocTag() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ docId, tagId }: { docId: string; tagId: string }) =>
      docsApi.removeTag(docId, tagId),
    onSuccess: (_, { docId }) => {
      qc.invalidateQueries({ queryKey: ['docs'] })
      qc.invalidateQueries({ queryKey: ['docs', docId] })
    },
    onError: () => toast.error('Failed to remove tag'),
  })
}
