import { useMutation, useQuery } from '@tanstack/react-query'
import type { UseMutationOptions } from '@tanstack/react-query'
import { api } from '@/shared/lib/api'
import type { FileInfo } from '@agencyos/types'

export function useFilePreviewUrl(fileId: string, enabled: boolean) {
  return useQuery<string | null>({
    queryKey: ['file-preview-url', fileId],
    enabled,
    staleTime: 0,
    gcTime: 0,
    retry: false,
    queryFn: async () => {
      const res = await api.get(`/files/${fileId}/preview`)
      return res.data?.data?.previewUrl ?? null
    },
  })
}

export function useFileDownloadUrl() {
  return useMutation({
    mutationFn: async (fileId: string) => {
      const res = await api.get(`/files/${fileId}/download`)
      const downloadUrl: string | undefined = res.data?.data?.downloadUrl
      if (!downloadUrl) throw new Error('No download URL')
      return downloadUrl
    },
  })
}

export function useDeliverableFiles(deliverableId: string) {
  return useQuery<FileInfo[]>({
    queryKey: ['deliverable-files', deliverableId],
    queryFn: async () => {
      const res = await api.get('/files', { params: { deliverableId, limit: 20 } })
      return res.data.data
    },
    enabled: !!deliverableId,
  })
}

export function useUploadDeliveryFiles() {
  return useMutation({
    mutationFn: async (formData: FormData) => {
      await api.post('/uploads', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
    },
  })
}

export function useLogDelivery(
  projectId: string,
  deliverableId: string,
  options?: UseMutationOptions<void, Error, { notes: string; deliveredAt: string }>,
) {
  return useMutation({
    mutationFn: async (body: { notes: string; deliveredAt: string }) => {
      await api.post(`/projects/${projectId}/deliverables/${deliverableId}/deliveries`, body)
    },
    ...options,
  })
}
