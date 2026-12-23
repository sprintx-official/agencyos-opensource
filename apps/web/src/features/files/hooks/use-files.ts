import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { filesApi } from '../api/files-api'
import type { ClientOption, FileMeta, FileRecord, ProjectOption } from '../types'

interface FilesQuery {
  typeFilter: string
  extractionFilter: string
  search: string
  sort: string
  page: number
  accountFilter: string
  projectFilter: string
}

const PAGE_SIZE = 50

export function useFilesList(q: FilesQuery, enabled: boolean) {
  return useQuery<{ data: FileRecord[]; meta: FileMeta }>({
    queryKey: ['files', q],
    queryFn: () =>
      filesApi.list({
        type: q.typeFilter || undefined,
        extractionStatus: q.extractionFilter || undefined,
        search: q.search || undefined,
        sort: q.sort,
        page: q.page,
        limit: PAGE_SIZE,
        accountId: q.accountFilter || undefined,
        projectId: q.projectFilter || undefined,
      }),
    enabled,
  })
}

export function useFileAccountOptions(enabled: boolean) {
  return useQuery<ClientOption[]>({
    queryKey: ['accounts', 'options'],
    queryFn: filesApi.accountOptions,
    enabled,
    staleTime: 5 * 60 * 1000,
  })
}

export function useFileProjectOptions() {
  return useQuery<ProjectOption[]>({
    queryKey: ['projects-list'],
    queryFn: filesApi.projectOptions,
  })
}

export async function downloadFile(fileId: string) {
  try {
    window.open(await filesApi.getDownloadUrl(fileId), '_blank')
  } catch {
    toast.error('Download failed')
  }
}

export function useDeleteFile() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => filesApi.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['files'] })
      toast.success('File deleted')
    },
    onError: () => toast.error('Failed to delete file'),
  })
}

export function useUploadFiles(onDone: (count: number) => void) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (formData: FormData) => filesApi.upload(formData),
    onSuccess: (_res, formData) => {
      queryClient.invalidateQueries({ queryKey: ['files'] })
      onDone(formData.getAll('files').length)
    },
    onError: () => toast.error('Upload failed'),
  })
}

export function useFilePreviewUrl(fileId: string | undefined) {
  return useQuery({
    queryKey: ['file-preview-url', fileId],
    queryFn: () => filesApi.getPreviewUrl(fileId!),
    enabled: !!fileId,
    retry: false,
    staleTime: 5 * 60 * 1000,
  })
}
