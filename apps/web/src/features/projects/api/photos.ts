import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { api } from '@/shared/lib/api'

export interface PhotoTarget {
  kind: 'project' | 'channel'
  targetId: string
}

export interface ConversationPhoto extends PhotoTarget {
  avatarUrl: string | null
  canChange: boolean
}

export const PHOTO_ACCEPT = 'image/jpeg,image/png,image/webp'
const MAX_PHOTO_BYTES = 5 * 1024 * 1024
const PHOTO_RULE = 'Use a JPG, PNG or WebP image under 5 MB'

const photoPath = (target: PhotoTarget) =>
  `/${target.kind === 'project' ? 'projects' : 'channels'}/${target.targetId}/avatar`

const isUsablePhoto = (file: File) =>
  PHOTO_ACCEPT.split(',').includes(file.type) && file.size <= MAX_PHOTO_BYTES

export function usePhotoActions(target: PhotoTarget) {
  const queryClient = useQueryClient()
  const refresh = () => {
    for (const key of ['conversations', 'projects', 'conversation-settings']) {
      void queryClient.invalidateQueries({ queryKey: [key] })
    }
  }
  const upload = useMutation({
    mutationFn: (file: File) => {
      const form = new FormData()
      form.append('avatar', file)
      return api.post(photoPath(target), form)
    },
    onSuccess: () => {
      refresh()
      toast.success('Photo updated')
    },
    onError: () => toast.error('Failed to update photo'),
  })
  const remove = useMutation({
    mutationFn: () => api.delete(photoPath(target)),
    onSuccess: () => {
      refresh()
      toast.success('Photo removed')
    },
    onError: () => toast.error('Failed to remove photo'),
  })

  return {
    upload: (file: File) => {
      if (!isUsablePhoto(file)) {
        toast.error(PHOTO_RULE)
        return
      }
      upload.mutate(file)
    },
    remove: () => remove.mutate(),
    busy: upload.isPending || remove.isPending,
  }
}
