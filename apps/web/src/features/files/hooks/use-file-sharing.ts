import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { filesApi } from '../api/files-api'

export function useShareFile() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ fileId, users }: { fileId: string; users: { userId: string }[] }) =>
      filesApi.share(fileId, users),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['files'] })
    },
    onError: () => toast.error('Failed to share file'),
  })
}

export function useRemoveFileShare() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ fileId, userId }: { fileId: string; userId: string }) =>
      filesApi.removeShare(fileId, userId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['files'] })
    },
    onError: () => toast.error('Failed to remove share'),
  })
}

export function useEnableFilePublicLink() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ fileId, password }: { fileId: string; password?: string }) =>
      filesApi.enablePublicLink(fileId, password),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['files'] })
    },
    onError: () => toast.error('Failed to enable public link'),
  })
}

export function useDisableFilePublicLink() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (fileId: string) => filesApi.disablePublicLink(fileId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['files'] })
    },
    onError: () => toast.error('Failed to disable public link'),
  })
}
