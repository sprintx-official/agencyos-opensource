import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { QueryClient } from '@tanstack/react-query'
import { api } from '@/shared/lib/api'
import type {
  AnniversaryLeaveAllocationsDTO,
  AttendanceLeaveReason,
  LeaveAllocationDTO,
  LeaveBalanceDTO,
  LeaveHalf,
  LeaveKind,
  LeaveRequestDTO,
  LeaveDetailsDTO,
  LeaveStatus,
  LeaveDeductionDTO,
  CreateLeaveDeductionInput,
} from './types'

const LV = ['leaves'] as const

function invalidateLeaveQueries(queryClient: QueryClient) {
  queryClient.invalidateQueries({ queryKey: LV })
  queryClient.invalidateQueries({ queryKey: ['attendance', 'chat-status'] })
  queryClient.invalidateQueries({ queryKey: ['attendance', 'year'] })
}

export function useMyLeaveBalance(asOf?: string, enabled = true) {
  return useQuery<LeaveBalanceDTO>({
    queryKey: [...LV, 'balance', asOf],
    queryFn: async () => (await api.get('/leaves/balance', { params: { asOf } })).data.data,
    enabled,
    staleTime: 30_000,
  })
}

export function useMyLeaveRequests(status?: LeaveStatus) {
  return useQuery<LeaveRequestDTO[]>({
    queryKey: [...LV, 'my-requests', status ?? 'all'],
    queryFn: async () => {
      const q = status ? `?status=${status}` : ''
      return (await api.get(`/leaves/my-requests${q}`)).data.data
    },
    staleTime: 15_000,
  })
}

export function useLeaveInbox(status?: LeaveStatus) {
  return useQuery<LeaveRequestDTO[]>({
    queryKey: [...LV, 'inbox', status ?? 'pending'],
    queryFn: async () => {
      const q = status ? `?status=${status}` : ''
      return (await api.get(`/leaves/inbox${q}`)).data.data
    },
    staleTime: 15_000,
  })
}

interface InboxMeta {
  isApprover: boolean
  reportsCount: number
}

export function useInboxMeta() {
  return useQuery<InboxMeta>({
    queryKey: [...LV, 'inbox', 'meta'],
    queryFn: async () => (await api.get('/leaves/inbox/meta')).data.data,
    staleTime: 60_000,
  })
}

interface ApplyLeaveBody {
  type?: AttendanceLeaveReason
  kind: LeaveKind
  half?: LeaveHalf
  startDate: string
  endDate: string
  shortStart?: string
  shortEnd?: string
  reason: string
}

export function useApplyLeave() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: ApplyLeaveBody) =>
      (await api.post('/leaves/apply', body)).data.data as LeaveRequestDTO,
    onSuccess: () => invalidateLeaveQueries(qc),
  })
}

export function useCancelLeave() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      await api.post(`/leaves/${id}/cancel`)
    },
    onSuccess: () => invalidateLeaveQueries(qc),
  })
}

interface ApproveLeaveVars {
  id: string
  type?: AttendanceLeaveReason
}

export function useApproveLeave() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (vars: ApproveLeaveVars) =>
      (await api.post(`/leaves/${vars.id}/approve`, vars.type ? { type: vars.type } : {})).data
        .data as LeaveRequestDTO,
    onSuccess: () => invalidateLeaveQueries(qc),
  })
}

export function useRejectLeave() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (vars: { id: string; decisionNote: string }) =>
      (await api.post(`/leaves/${vars.id}/reject`, { decisionNote: vars.decisionNote })).data
        .data as LeaveRequestDTO,
    onSuccess: () => invalidateLeaveQueries(qc),
  })
}

export function useManagerApproveLeave() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) =>
      (await api.post(`/leaves/${id}/manager-approve`, {})).data.data as LeaveRequestDTO,
    onSuccess: () => invalidateLeaveQueries(qc),
  })
}

export function useManagerRejectLeave() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (vars: { id: string; decisionNote: string }) =>
      (
        await api.post(`/leaves/${vars.id}/manager-reject`, {
          decisionNote: vars.decisionNote,
        })
      ).data.data as LeaveRequestDTO,
    onSuccess: () => invalidateLeaveQueries(qc),
  })
}

export function useCancelDecidedLeave() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) =>
      (await api.post(`/leaves/${id}/admin-cancel`, {})).data.data as LeaveRequestDTO,
    onSuccess: () => invalidateLeaveQueries(qc),
  })
}

export function useDeleteLeave() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/leaves/${id}`)
    },
    onSuccess: () => invalidateLeaveQueries(qc),
  })
}

export function useAllLeaveRequests(filter: {
  status?: LeaveStatus
  userId?: string
  type?: AttendanceLeaveReason
  from?: string
  to?: string
}) {
  const params = new URLSearchParams()
  for (const [k, v] of Object.entries(filter)) {
    if (v) params.set(k, String(v))
  }
  const qs = params.toString()
  return useQuery<LeaveRequestDTO[]>({
    queryKey: [...LV, 'admin', 'requests', qs],
    queryFn: async () => (await api.get(`/leaves/requests${qs ? `?${qs}` : ''}`)).data.data,
    staleTime: 15_000,
  })
}

export function useAnniversaryLeaveAllocations(userId: string | null, asOf: string) {
  return useQuery<AnniversaryLeaveAllocationsDTO>({
    queryKey: [...LV, 'admin', 'anniversary-allocations', userId, asOf],
    queryFn: async () =>
      (await api.get('/leaves/anniversary-allocations', { params: { userId, asOf } })).data.data,
    enabled: !!userId && !!asOf,
    staleTime: 15_000,
  })
}

interface UpsertAnniversaryAllocationBody {
  userId: string
  periodStart: string
  type: AttendanceLeaveReason
  totalDays: number
  used?: number | null
}

export function useUpsertAnniversaryLeaveAllocation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (body: UpsertAnniversaryAllocationBody) =>
      (await api.put('/leaves/anniversary-allocations', body)).data.data as LeaveAllocationDTO,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: LV }),
  })
}

export function useLeaveDetails(id: string | null) {
  return useQuery<LeaveDetailsDTO>({
    queryKey: [...LV, 'admin', 'details', id],
    queryFn: async () => (await api.get(`/leaves/requests/${id}`)).data.data,
    enabled: !!id,
  })
}

export function useLeaveDeductions(userId?: string) {
  return useQuery<LeaveDeductionDTO[]>({
    queryKey: [...LV, 'deductions', userId ?? 'all'],
    queryFn: async () =>
      (await api.get('/leaves/deductions', { params: { userId: userId || undefined } })).data.data,
    staleTime: 15_000,
  })
}

export function useCreateLeaveDeduction() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: CreateLeaveDeductionInput) =>
      (await api.post('/leaves/deductions', body)).data.data as LeaveDeductionDTO,
    onSuccess: () => invalidateLeaveQueries(qc),
  })
}

export function useDeleteLeaveDeduction() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/leaves/deductions/${id}`)
    },
    onSuccess: () => invalidateLeaveQueries(qc),
  })
}
