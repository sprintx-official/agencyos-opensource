import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/shared/lib/api'
import type {
  CandidateDTO,
  InterviewDTO,
  InterviewReportDTO,
  InterviewResponseDTO,
  InterviewResponseRating,
  InterviewStatus,
  QuestionCategory,
  QuestionHistoryDTO,
  QuestionInterviewType,
  StageAssignmentDTO,
} from './types'

const HIRING = ['hiring'] as const

interface InterviewsFilter {
  candidateId?: string
  status?: InterviewStatus
  type?: QuestionInterviewType
  q?: string
}

export function useInterviews(filter: InterviewsFilter = {}) {
  const params = new URLSearchParams()
  if (filter.candidateId) params.set('candidateId', filter.candidateId)
  if (filter.status) params.set('status', filter.status)
  if (filter.type) params.set('type', filter.type)
  if (filter.q) params.set('q', filter.q)
  const qs = params.toString()
  return useQuery<InterviewDTO[]>({
    queryKey: [...HIRING, 'interviews', qs],
    queryFn: async () => (await api.get(`/hiring/interviews${qs ? `?${qs}` : ''}`)).data.data,
    staleTime: 15_000,
  })
}

interface InterviewBody {
  candidateId: string
  interviewerId: string
  type: QuestionInterviewType
  scheduledDate: string
  scheduledTime: string
  durationMinutes?: number
  location?: string | null
  meetingLink?: string | null
  notes?: string | null
}

export function useScheduleInterview() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: InterviewBody) =>
      (await api.post('/hiring/interviews', body)).data.data as InterviewDTO,
    onSuccess: () => qc.invalidateQueries({ queryKey: HIRING }),
  })
}

interface InterviewUpdateBody {
  type?: QuestionInterviewType
  interviewerId?: string
  scheduledDate?: string
  scheduledTime?: string
  durationMinutes?: number
  location?: string | null
  meetingLink?: string | null
  notes?: string | null
  feedback?: string | null
  rating?: number | null
  status?: InterviewStatus
}

export function useUpdateInterview() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (vars: { id: string; body: InterviewUpdateBody }) =>
      (await api.patch(`/hiring/interviews/${vars.id}`, vars.body)).data.data as InterviewDTO,
    onSuccess: () => qc.invalidateQueries({ queryKey: HIRING }),
  })
}

export function useRescheduleInterview() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (vars: {
      id: string
      body: {
        scheduledDate: string
        scheduledTime: string
        durationMinutes?: number
        reason?: string | null
      }
    }) =>
      (await api.post(`/hiring/interviews/${vars.id}/reschedule`, vars.body)).data
        .data as InterviewDTO,
    onSuccess: () => qc.invalidateQueries({ queryKey: HIRING }),
  })
}

export function useCancelInterview() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (vars: { id: string; reason?: string | null }) =>
      (await api.post(`/hiring/interviews/${vars.id}/cancel`, { reason: vars.reason ?? null })).data
        .data as InterviewDTO,
    onSuccess: () => qc.invalidateQueries({ queryKey: HIRING }),
  })
}

export function useCandidateAssignments(candidateId: string | undefined) {
  return useQuery<StageAssignmentDTO>({
    queryKey: [...HIRING, 'assignments', candidateId],
    queryFn: async () => (await api.get(`/hiring/candidates/${candidateId}/assignments`)).data.data,
    enabled: !!candidateId,
    staleTime: 10_000,
  })
}

interface AssignInterviewersBody {
  callInterview?: string[]
  technicalInterview?: string[]
  finalInterview?: string[]
}

export function useAssignInterviewers() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (vars: { candidateId: string; body: AssignInterviewersBody }) =>
      (await api.put(`/hiring/candidates/${vars.candidateId}/assignments`, vars.body)).data
        .data as StageAssignmentDTO,
    onSuccess: () => qc.invalidateQueries({ queryKey: HIRING }),
  })
}

export function useUpdateInterviewerRemarks() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (vars: { id: string; interviewerRemarks: string | null }) =>
      (
        await api.patch(`/hiring/candidates/${vars.id}/interviewer-remarks`, {
          interviewerRemarks: vars.interviewerRemarks,
        })
      ).data.data as CandidateDTO,
    onSuccess: () => qc.invalidateQueries({ queryKey: HIRING }),
  })
}

export function useInterviewResponses(interviewId: string | undefined) {
  return useQuery<InterviewResponseDTO[]>({
    queryKey: [...HIRING, 'responses', interviewId],
    queryFn: async () => (await api.get(`/hiring/interviews/${interviewId}/questions`)).data.data,
    enabled: !!interviewId,
    staleTime: 10_000,
  })
}

export function useGenerateQuestions() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (vars: {
      interviewId: string
      count: number
      category: 'All' | QuestionCategory
    }) => {
      const params = new URLSearchParams({ count: String(vars.count) })
      if (vars.category !== 'All') params.set('category', vars.category)
      return (await api.post(`/hiring/interviews/${vars.interviewId}/questions/generate?${params}`))
        .data.data as InterviewResponseDTO[]
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: HIRING }),
  })
}

interface UpdateResponseBody {
  answer?: string | null
  rating?: InterviewResponseRating
  interviewerNotes?: string | null
}

export function useUpdateResponse() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (vars: {
      interviewId: string
      responseId: string
      body: UpdateResponseBody
    }) =>
      (
        await api.put(
          `/hiring/interviews/${vars.interviewId}/questions/${vars.responseId}`,
          vars.body,
        )
      ).data.data as InterviewResponseDTO,
    onMutate: async (vars) => {
      const key = [...HIRING, 'responses', vars.interviewId]
      await qc.cancelQueries({ queryKey: key })
      const previous = qc.getQueryData<InterviewResponseDTO[]>(key)
      if (previous) {
        qc.setQueryData<InterviewResponseDTO[]>(
          key,
          previous.map((r) => (r.id === vars.responseId ? { ...r, ...vars.body } : r)),
        )
      }
      return { key, previous }
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previous) qc.setQueryData(ctx.key, ctx.previous)
    },
    onSettled: (_data, _err, vars) =>
      qc.invalidateQueries({ queryKey: [...HIRING, 'responses', vars.interviewId] }),
  })
}

export function useInterviewReport(interviewId: string | undefined, enabled = true) {
  return useQuery<InterviewReportDTO>({
    queryKey: [...HIRING, 'report', interviewId],
    queryFn: async () => (await api.get(`/hiring/interviews/${interviewId}/report`)).data.data,
    enabled: !!interviewId && enabled,
    staleTime: 5_000,
  })
}

export function useCandidateQuestionHistory(candidateId: string | undefined, enabled = true) {
  return useQuery<QuestionHistoryDTO>({
    queryKey: [...HIRING, 'question-history', candidateId],
    queryFn: async () =>
      (await api.get(`/hiring/candidates/${candidateId}/question-history`)).data.data,
    enabled: !!candidateId && enabled,
    staleTime: 10_000,
  })
}
