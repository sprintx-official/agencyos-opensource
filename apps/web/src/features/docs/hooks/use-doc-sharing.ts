import { useMutation, useQueryClient } from '@tanstack/react-query'
import { isAxiosError } from 'axios'
import { toast } from 'sonner'
import { docsApi } from '../api/docs-api'

function errorMessage(err: unknown, fallback: string): string {
  if (isAxiosError(err)) {
    const msg = err.response?.data?.error?.message
    if (typeof msg === 'string' && msg.trim()) return msg
  }
  return fallback
}

export function useShareDoc() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      docId,
      users,
    }: {
      docId: string
      users: { userId: string; permission: 'VIEW' | 'EDIT' }[]
    }) => docsApi.share(docId, users),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['docs'] })
    },
    onError: (err) => toast.error(errorMessage(err, 'Failed to share doc')),
  })
}

export function useUpdateDocShare() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      docId,
      userId,
      permission,
    }: {
      docId: string
      userId: string
      permission: 'VIEW' | 'EDIT'
    }) => docsApi.updateShare(docId, userId, permission),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['docs'] }),
    onError: (err) => toast.error(errorMessage(err, 'Failed to update share')),
  })
}

export function useRemoveDocShare() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ docId, userId }: { docId: string; userId: string }) =>
      docsApi.removeShare(docId, userId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['docs'] })
    },
    onError: (err) => toast.error(errorMessage(err, 'Failed to remove share')),
  })
}

export function useEnablePublicLink() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ docId, password }: { docId: string; password?: string }) =>
      docsApi.enablePublicLink(docId, password),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['docs'] })
    },
    onError: (err) => toast.error(errorMessage(err, 'Failed to enable public link')),
  })
}

export function useDisablePublicLink() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: docsApi.disablePublicLink,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['docs'] })
    },
    onError: (err) => toast.error(errorMessage(err, 'Failed to disable public link')),
  })
}

export function useShareDocTag() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      tagId,
      users,
    }: {
      tagId: string
      users: { userId: string; permission: 'VIEW' | 'EDIT' }[]
    }) => docsApi.shareTag(tagId, users),
    onSuccess: (_, { tagId }) => {
      qc.invalidateQueries({ queryKey: ['doc-tags'] })
      qc.invalidateQueries({ queryKey: ['doc-tags', tagId, 'shares'] })
      toast.success('Tag shared')
    },
    onError: () => toast.error('Failed to share tag'),
  })
}

export function useRemoveDocTagShare() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ tagId, userId }: { tagId: string; userId: string }) =>
      docsApi.removeTagShare(tagId, userId),
    onSuccess: (_, { tagId }) => {
      qc.invalidateQueries({ queryKey: ['doc-tags'] })
      qc.invalidateQueries({ queryKey: ['doc-tags', tagId, 'shares'] })
      toast.success('Tag share removed')
    },
    onError: () => toast.error('Failed to remove tag share'),
  })
}
