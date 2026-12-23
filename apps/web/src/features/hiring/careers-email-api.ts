import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/shared/lib/api'
import type {
  BulkCareersEmailDismissDTO,
  BulkCareersEmailImportDTO,
  BulkCareersEmailImportItem,
  CandidateDTO,
  CareersEmailCandidateDTO,
  CareersEmailIntegrationDTO,
} from './types'

const HIRING = ['hiring'] as const
export const CAREERS_EMAIL_QUERY_KEY = [...HIRING, 'careers-email'] as const

interface CareersEmailAttachmentRequest {
  messageId: string
  attachmentId: string
}

interface ImportCareersEmailCandidateRequest extends CareersEmailAttachmentRequest {
  name: string
}

export function useCareersEmailIntegration() {
  return useQuery<CareersEmailIntegrationDTO>({
    queryKey: [...CAREERS_EMAIL_QUERY_KEY, 'status'],
    queryFn: async () => (await api.get('/hiring/careers-email/status')).data.data,
    staleTime: 60_000,
    retry: false,
  })
}

export function useCareersEmailCandidates(enabled: boolean) {
  return useQuery<CareersEmailCandidateDTO[]>({
    queryKey: [...CAREERS_EMAIL_QUERY_KEY, 'messages'],
    queryFn: async () => (await api.get('/hiring/careers-email/messages')).data.data,
    enabled,
    staleTime: 15_000,
    retry: false,
  })
}

export async function fetchCareersEmailAttachmentBlob(
  request: CareersEmailAttachmentRequest,
): Promise<Blob> {
  return (
    await api.post('/hiring/careers-email/preview', request, {
      responseType: 'blob',
    })
  ).data
}

export function useImportCareersEmailCandidate() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (request: ImportCareersEmailCandidateRequest) =>
      (await api.post('/hiring/careers-email/import', request)).data.data as CandidateDTO,
    onSettled: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: CAREERS_EMAIL_QUERY_KEY }),
        qc.invalidateQueries({ queryKey: [...HIRING, 'candidates'] }),
      ])
    },
  })
}

export function useBulkImportCareersEmailCandidates() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (items: BulkCareersEmailImportItem[]) =>
      (await api.post('/hiring/careers-email/import/bulk', { items })).data
        .data as BulkCareersEmailImportDTO,
    onSettled: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: CAREERS_EMAIL_QUERY_KEY }),
        qc.invalidateQueries({ queryKey: [...HIRING, 'candidates'] }),
      ])
    },
  })
}

export function useBulkDismissCareersEmailCandidates() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (messageIds: string[]) =>
      (await api.post('/hiring/careers-email/dismiss/bulk', { messageIds })).data
        .data as BulkCareersEmailDismissDTO,
    onSettled: async () => {
      await qc.invalidateQueries({ queryKey: CAREERS_EMAIL_QUERY_KEY })
    },
  })
}
