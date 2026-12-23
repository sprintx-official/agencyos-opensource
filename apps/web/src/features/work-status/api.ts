import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type {
  BulkBenchConfirmResult,
  BulkBenchPreview,
  WorkDayStatusDTO,
  WorkStatusReviewRow,
} from '@agencyos/types'
import type { BulkBenchConfirmInput, BulkBenchPreviewInput } from '@agencyos/validation'
import { api, extractErrorMessage } from '@/shared/lib/api'

interface DeclareBenchInput {
  date: string
  hours: number
  reason: string
  note?: string
}

interface AddBenchForMemberInput extends DeclareBenchInput {
  userId: string
}

export function useMyWorkStatus(date?: string) {
  return useQuery<WorkDayStatusDTO>({
    queryKey: ['work-status', 'me', date ?? 'today'],
    queryFn: async () => {
      const res = await api.get(date ? '/work-status/me' : '/work-status/me/today', {
        params: date ? { date } : {},
      })
      return res.data.data
    },
  })
}

export function useDeclareBench() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: DeclareBenchInput) => {
      const res = await api.post('/work-status/bench-requests', input)
      return res.data.data as WorkDayStatusDTO
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['work-status'] })
      queryClient.invalidateQueries({ queryKey: ['team-lead-dashboard'] })
      toast.success('Bench request submitted')
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Failed to submit bench request')),
  })
}

export function useAddBenchForMember() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: AddBenchForMemberInput) => {
      const res = await api.post('/work-status/team-bench', input)
      return res.data.data as WorkDayStatusDTO
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['work-status'] })
      queryClient.invalidateQueries({ queryKey: ['team-lead-dashboard'] })
      toast.success('Bench added')
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Failed to add bench')),
  })
}

export function useReviewBenchRequest() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: { id: string; decision: 'approve' | 'reject'; note?: string }) => {
      const res = await api.patch(`/work-status/bench-requests/${input.id}/review`, {
        decision: input.decision,
        note: input.note ?? '',
      })
      return res.data.data as WorkDayStatusDTO
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['work-status'] })
      queryClient.invalidateQueries({ queryKey: ['team-lead-dashboard'] })
      toast.success('Bench request reviewed')
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Failed to review bench request')),
  })
}

export function useBulkBenchPreview(input: BulkBenchPreviewInput | null) {
  return useQuery<BulkBenchPreview>({
    queryKey: ['work-status', 'bulk-preview', input],
    enabled: input !== null,
    queryFn: async ({ signal }) => {
      if (!input) throw new Error('Bulk bench preview input is required')
      const res = await api.post('/work-status/bulk/preview', input, { signal })
      return res.data.data as BulkBenchPreview
    },
  })
}

export function useConfirmBulkBench() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: BulkBenchConfirmInput) => {
      const res = await api.post('/work-status/bulk/confirm', input)
      return res.data.data as BulkBenchConfirmResult
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['work-status'] })
      queryClient.invalidateQueries({ queryKey: ['team-lead-dashboard'] })
      queryClient.invalidateQueries({ queryKey: ['attendance'] })
      const completed = result.created + result.approved
      if (result.skipped > 0) {
        toast.warning(`${completed} bench entries completed · ${result.skipped} skipped`)
      } else {
        toast.success(`${completed} bench entries completed`)
      }
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Failed to confirm bench entries')),
  })
}

export function useTeamWorkStatus(args: {
  teamId: string
  period: string
  date: Date
  memberId?: string | null
}) {
  return useQuery<WorkStatusReviewRow[]>({
    queryKey: [
      'team-lead-dashboard',
      'work-status',
      args.teamId,
      args.period,
      args.date.toISOString(),
      args.memberId ?? null,
    ],
    enabled: Boolean(args.teamId),
    queryFn: async () => {
      const res = await api.get('/team-lead-dashboard/work-status', {
        params: {
          teamId: args.teamId,
          period: args.period,
          date: args.date.toISOString(),
          ...(args.memberId ? { memberId: args.memberId } : {}),
        },
      })
      return res.data.data
    },
  })
}
