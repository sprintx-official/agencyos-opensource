import { isAxiosError } from 'axios'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/shared/lib/api'
import type {
  CandidateDTO,
  CandidateStatus,
  EducationLevel,
  JobOpeningDTO,
  JobOpeningStatus,
  PositionDTO,
  PositionSort,
  PositionStatus,
  QuestionCategory,
  QuestionDTO,
  QuestionInterviewType,
} from './types'

export * from './interviews-api'
export * from './resume-api'
export * from './careers-email-api'

const HIRING = ['hiring'] as const

interface PositionsFilter {
  status?: PositionStatus
  sort?: PositionSort
  q?: string
}

export function usePositions(filter: PositionsFilter = {}) {
  const params = new URLSearchParams()
  if (filter.status) params.set('status', filter.status)
  if (filter.sort) params.set('sort', filter.sort)
  if (filter.q) params.set('q', filter.q)
  const qs = params.toString()
  return useQuery<PositionDTO[]>({
    queryKey: [...HIRING, 'positions', qs],
    queryFn: async () => (await api.get(`/hiring/positions${qs ? `?${qs}` : ''}`)).data.data,
    staleTime: 30_000,
  })
}

interface PositionBody {
  title: string
  description?: string | null
  department?: string | null
  location?: string | null
  status?: PositionStatus
}

export function useCreatePosition() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: PositionBody) =>
      (await api.post('/hiring/positions', body)).data.data as PositionDTO,
    onSuccess: () => qc.invalidateQueries({ queryKey: HIRING }),
  })
}

export function useUpdatePosition() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (vars: { id: string; body: Partial<PositionBody> }) =>
      (await api.patch(`/hiring/positions/${vars.id}`, vars.body)).data.data as PositionDTO,
    onSuccess: () => qc.invalidateQueries({ queryKey: HIRING }),
  })
}

export function useDeletePosition() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => (await api.delete(`/hiring/positions/${id}`)).data.data,
    onSuccess: () => qc.invalidateQueries({ queryKey: HIRING }),
  })
}

interface JobOpeningsFilter {
  status?: JobOpeningStatus
  positionId?: string
  q?: string
}

export function useJobOpenings(filter: JobOpeningsFilter = {}, enabled = true) {
  const params = new URLSearchParams()
  if (filter.status) params.set('status', filter.status)
  if (filter.positionId) params.set('positionId', filter.positionId)
  if (filter.q) params.set('q', filter.q)
  const qs = params.toString()
  return useQuery<JobOpeningDTO[]>({
    queryKey: [...HIRING, 'job-openings', qs],
    queryFn: async () => (await api.get(`/hiring/job-openings${qs ? `?${qs}` : ''}`)).data.data,
    enabled,
    staleTime: 15_000,
  })
}

export function useJobOpening(id: string | undefined) {
  return useQuery<JobOpeningDTO>({
    queryKey: [...HIRING, 'job-opening', id],
    queryFn: async () => (await api.get(`/hiring/job-openings/${id}`)).data.data,
    enabled: !!id,
    staleTime: 10_000,
  })
}

interface JobOpeningBody {
  positionId: string
  jobCode?: string
  quantity?: number
  deadline?: string | null
  description?: string | null
  requirements?: string | null
  salaryRange?: string | null
  status?: JobOpeningStatus
}

export function useCreateJobOpening() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: JobOpeningBody) =>
      (await api.post('/hiring/job-openings', body)).data.data as JobOpeningDTO,
    onSuccess: () => qc.invalidateQueries({ queryKey: HIRING }),
  })
}

export function useUpdateJobOpening() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (vars: { id: string; body: Partial<JobOpeningBody> }) =>
      (await api.patch(`/hiring/job-openings/${vars.id}`, vars.body)).data.data as JobOpeningDTO,
    onSuccess: () => qc.invalidateQueries({ queryKey: HIRING }),
  })
}

export function useDeleteJobOpening() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => (await api.delete(`/hiring/job-openings/${id}`)).data.data,
    onSuccess: () => qc.invalidateQueries({ queryKey: HIRING }),
  })
}

interface CandidatesFilter {
  status?: CandidateStatus
  jobOpeningId?: string
  q?: string
}

export function useCandidates(filter: CandidatesFilter = {}) {
  const params = new URLSearchParams()
  if (filter.status) params.set('status', filter.status)
  if (filter.jobOpeningId) params.set('jobOpeningId', filter.jobOpeningId)
  if (filter.q) params.set('q', filter.q)
  const qs = params.toString()
  return useQuery<CandidateDTO[]>({
    queryKey: [...HIRING, 'candidates', qs],
    queryFn: async () => (await api.get(`/hiring/candidates${qs ? `?${qs}` : ''}`)).data.data,
    staleTime: 15_000,
  })
}

export function useCandidate(id: string | undefined) {
  return useQuery<CandidateDTO>({
    queryKey: [...HIRING, 'candidate', id],
    queryFn: async () => (await api.get(`/hiring/candidates/${id}`)).data.data,
    enabled: !!id,
    staleTime: 10_000,
    // A 4xx answer is final; retrying only keeps the page on "Loading".
    retry: (failures, error) =>
      !(isAxiosError(error) && (error.response?.status ?? 0) < 500) && failures < 2,
  })
}

export interface CandidateBody {
  name: string
  email?: string | null
  phone?: string | null
  city?: string | null
  institute?: string | null
  educationLevel?: EducationLevel | null
  graduationYear?: number | null
  currentPosition?: string | null
  currentCompany?: string | null
  experienceYears?: number | null
  noticePeriod?: string | null
  reasonToSwitch?: string | null
  currentSalary?: number | null
  expectedSalary?: number | null
  expectedSalaryPartTime?: number | null
  appliedJobOpeningId?: string | null
  loomLink?: string | null
  hrRemarks?: string | null
  interviewerRemarks?: string | null
  status?: CandidateStatus
}

function mergeCandidateUpdate(
  current: CandidateDTO | undefined,
  candidate: CandidateDTO,
  body: Partial<CandidateBody>,
) {
  if (!current) return candidate

  const fields = new Set(Object.keys(body) as Array<keyof CandidateDTO>)
  if ('appliedJobOpeningId' in body) {
    fields.add('appliedJobOpeningCode')
    fields.add('appliedJobOpeningTitle')
  }
  const merged = [...fields].reduce<CandidateDTO>(
    (next, field) => ({ ...next, [field]: candidate[field] }),
    current,
  )

  return candidate.updatedAt > current.updatedAt
    ? { ...merged, updatedAt: candidate.updatedAt }
    : merged
}

export function useCreateCandidate() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: CandidateBody) =>
      (await api.post('/hiring/candidates', body)).data.data as CandidateDTO,
    onSuccess: () => qc.invalidateQueries({ queryKey: HIRING }),
  })
}

export function useUpdateCandidate() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (vars: { id: string; body: Partial<CandidateBody> }) =>
      (await api.patch(`/hiring/candidates/${vars.id}`, vars.body)).data.data as CandidateDTO,
    onSuccess: (candidate, vars) => {
      qc.setQueryData<CandidateDTO>([...HIRING, 'candidate', candidate.id], (current) =>
        mergeCandidateUpdate(current, candidate, vars.body),
      )
      const lists = qc.getQueriesData<CandidateDTO[]>({ queryKey: [...HIRING, 'candidates'] })
      for (const [key, list] of lists) {
        if (!list?.some((item) => item.id === candidate.id)) continue
        qc.setQueryData(
          key,
          list.map((item) =>
            item.id === candidate.id ? mergeCandidateUpdate(item, candidate, vars.body) : item,
          ),
        )
      }
      void qc.invalidateQueries({ queryKey: HIRING })
    },
  })
}

export function useUpdateCandidateStatus() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (vars: { id: string; status: CandidateStatus }) =>
      (await api.patch(`/hiring/candidates/${vars.id}/status`, { status: vars.status })).data
        .data as CandidateDTO,
    onMutate: async (vars) => {
      await qc.cancelQueries({ queryKey: [...HIRING, 'candidates'] })
      const snapshots = qc.getQueriesData<CandidateDTO[]>({ queryKey: [...HIRING, 'candidates'] })
      for (const [key, list] of snapshots) {
        if (!list) continue
        qc.setQueryData(
          key,
          list.map((c) => (c.id === vars.id ? { ...c, status: vars.status } : c)),
        )
      }
      return { snapshots }
    },
    onError: (_err, _vars, ctx) => {
      ctx?.snapshots.forEach(([key, list]) => qc.setQueryData(key, list))
    },
    onSettled: () => qc.invalidateQueries({ queryKey: HIRING }),
  })
}

export function useDeleteCandidate() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => (await api.delete(`/hiring/candidates/${id}`)).data.data,
    onSuccess: () => qc.invalidateQueries({ queryKey: HIRING }),
  })
}

interface QuestionsFilter {
  interviewType?: QuestionInterviewType
  category?: QuestionCategory
  tag?: string
  isActive?: 'true' | 'false'
  q?: string
}

export function useQuestions(filter: QuestionsFilter = {}) {
  const params = new URLSearchParams()
  if (filter.interviewType) params.set('interviewType', filter.interviewType)
  if (filter.category) params.set('category', filter.category)
  if (filter.tag) params.set('tag', filter.tag)
  if (filter.isActive) params.set('isActive', filter.isActive)
  if (filter.q) params.set('q', filter.q)
  const qs = params.toString()
  return useQuery<QuestionDTO[]>({
    queryKey: [...HIRING, 'questions', qs],
    queryFn: async () => (await api.get(`/hiring/questions${qs ? `?${qs}` : ''}`)).data.data,
    staleTime: 15_000,
  })
}

interface QuestionBody {
  questionText: string
  idealAnswer?: string | null
  category: QuestionCategory
  interviewType: QuestionInterviewType
  tags?: string[]
  isActive?: boolean
}

export function useCreateQuestion() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: QuestionBody) =>
      (await api.post('/hiring/questions', body)).data.data as QuestionDTO,
    onSuccess: () => qc.invalidateQueries({ queryKey: HIRING }),
  })
}

export function useUpdateQuestion() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (vars: { id: string; body: Partial<QuestionBody> }) =>
      (await api.patch(`/hiring/questions/${vars.id}`, vars.body)).data.data as QuestionDTO,
    onSuccess: () => qc.invalidateQueries({ queryKey: HIRING }),
  })
}

export function useDeleteQuestion() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => (await api.delete(`/hiring/questions/${id}`)).data.data,
    onSuccess: () => qc.invalidateQueries({ queryKey: HIRING }),
  })
}

export interface InterviewerCandidateUser {
  id: string
  firstName: string
  lastName: string
  email: string
  role: string
  avatarUrl: string | null
}

export function useActiveUsers() {
  return useQuery<InterviewerCandidateUser[]>({
    queryKey: ['users', 'active'],
    queryFn: async () => (await api.get('/users', { params: { status: 'ACTIVE' } })).data.data,
    staleTime: 60_000,
  })
}
