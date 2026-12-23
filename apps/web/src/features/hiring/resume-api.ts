import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/shared/lib/api'
import type { CandidateDTO, CandidateResumeExtractionDTO, CandidateResumeFillJobDTO } from './types'

const HIRING = ['hiring'] as const

export function useUploadResume() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (vars: { id: string; file: File }) => {
      const formData = new FormData()
      formData.append('resume', vars.file)
      return (
        await api.post(`/hiring/candidates/${vars.id}/resume`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        })
      ).data.data as CandidateDTO
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: HIRING }),
  })
}

export function useResumeExtraction(candidateId: string | undefined) {
  return useQuery<CandidateResumeExtractionDTO>({
    queryKey: [...HIRING, 'candidate', candidateId, 'resume-extraction'],
    queryFn: async () =>
      (await api.get(`/hiring/candidates/${candidateId}/resume/extraction`)).data.data,
    enabled: !!candidateId,
    refetchInterval: (query) => {
      const status = query.state.data?.status
      return status === 'PENDING' || status === 'PROCESSING' ? 1500 : false
    },
  })
}

export function useStartResumeExtraction() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (candidateId: string) =>
      (await api.post(`/hiring/candidates/${candidateId}/resume/extraction`)).data
        .data as CandidateResumeExtractionDTO,
    onSuccess: (data, candidateId) => {
      qc.setQueryData([...HIRING, 'candidate', candidateId, 'resume-extraction'], data)
    },
  })
}

export function useStartCandidateResumeFill() {
  return useMutation({
    mutationFn: async ({ candidateId, requestId }: { candidateId: string; requestId: string }) =>
      (await api.post(`/hiring/candidates/${candidateId}/resume/fill`, { requestId })).data
        .data as CandidateResumeFillJobDTO,
  })
}

export function useCandidateResumeFillJob(candidateId?: string, jobId?: string) {
  return useQuery<CandidateResumeFillJobDTO>({
    queryKey: [...HIRING, 'candidate', candidateId, 'resume-fill', jobId],
    queryFn: async () =>
      (await api.get(`/hiring/candidates/${candidateId}/resume/fill/${jobId}`)).data.data,
    enabled: !!candidateId && !!jobId,
    refetchInterval: (query) => {
      const status = query.state.data?.status
      return status === 'PENDING' || status === 'PROCESSING' ? 1500 : false
    },
  })
}
