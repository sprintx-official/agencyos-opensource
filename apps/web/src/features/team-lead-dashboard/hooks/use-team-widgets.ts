import { useMutation, useQuery } from '@tanstack/react-query'
import { api } from '@/shared/lib/api'
import type {
  ScopeArgs,
  ListStatus,
  DeliverableDTO,
  TeamProjectDTO,
  TaskDTO,
  BlockerDTO,
  SummaryDTO,
  CapacityDTO,
  TeamHoursResult,
  AttendanceResult,
  MeetingDTO,
} from '../types'

function scopeParams({ teamId, period, date, memberId }: ScopeArgs) {
  return {
    teamId,
    period,
    date: date.toISOString(),
    ...(memberId ? { memberId } : {}),
  }
}

function scopeKey({ teamId, period, date, memberId }: ScopeArgs) {
  return [teamId, period, date.toISOString(), memberId ?? null] as const
}

export function useTeamSummary(args: ScopeArgs) {
  return useQuery<SummaryDTO>({
    queryKey: ['team-lead-dashboard', 'summary', ...scopeKey(args)],
    enabled: Boolean(args.teamId),
    queryFn: async () => {
      const res = await api.get('/team-lead-dashboard/summary', { params: scopeParams(args) })
      return res.data.data
    },
  })
}

interface ListArgs {
  teamId: string
  status: ListStatus
  memberId?: string | null
  enabled?: boolean
}

export function useTeamDeliverableList({ teamId, status, memberId, enabled = true }: ListArgs) {
  return useQuery<DeliverableDTO[]>({
    queryKey: ['team-lead-dashboard', 'deliverables', teamId, status, memberId ?? null],
    enabled: enabled && Boolean(teamId),
    queryFn: async () => {
      const res = await api.get('/team-lead-dashboard/deliverables', {
        params: { teamId, status, ...(memberId ? { memberId } : {}) },
      })
      return res.data.data
    },
  })
}

export function useTeamProjects({ teamId, status, memberId, enabled = true }: ListArgs) {
  return useQuery<TeamProjectDTO[]>({
    queryKey: ['team-lead-dashboard', 'projects', teamId, status, memberId ?? null],
    enabled: enabled && Boolean(teamId),
    queryFn: async () => {
      const res = await api.get('/team-lead-dashboard/projects', {
        params: { teamId, status, ...(memberId ? { memberId } : {}) },
      })
      return res.data.data
    },
  })
}

export function useTeamTasks(args: ScopeArgs, status: ListStatus) {
  return useQuery<TaskDTO[]>({
    queryKey: ['team-lead-dashboard', 'tasks', ...scopeKey(args), status],
    enabled: Boolean(args.teamId),
    queryFn: async () => {
      const res = await api.get('/team-lead-dashboard/tasks', {
        params: { ...scopeParams(args), status },
      })
      return res.data.data
    },
  })
}

export function useTeamBlockers(args: ScopeArgs, status: ListStatus) {
  return useQuery<BlockerDTO[]>({
    queryKey: ['team-lead-dashboard', 'blockers', ...scopeKey(args), status],
    enabled: Boolean(args.teamId),
    queryFn: async () => {
      const res = await api.get('/team-lead-dashboard/blockers', {
        params: { ...scopeParams(args), status },
      })
      return res.data.data
    },
  })
}

export function useTeamCapacity(args: ScopeArgs) {
  return useQuery<CapacityDTO>({
    queryKey: ['team-lead-dashboard', 'capacity', ...scopeKey(args)],
    enabled: Boolean(args.teamId),
    queryFn: async () => {
      const res = await api.get('/team-lead-dashboard/capacity', { params: scopeParams(args) })
      return res.data.data
    },
  })
}

export function useTeamHours(args: ScopeArgs) {
  return useQuery<TeamHoursResult>({
    queryKey: ['team-lead-dashboard', 'hours', ...scopeKey(args)],
    enabled: Boolean(args.teamId),
    queryFn: async () => {
      const res = await api.get('/team-lead-dashboard/hours', { params: scopeParams(args) })
      return res.data.data
    },
  })
}

export function useTeamAttendance(args: ScopeArgs) {
  return useQuery<AttendanceResult>({
    queryKey: ['team-lead-dashboard', 'attendance', ...scopeKey(args)],
    enabled: Boolean(args.teamId),
    queryFn: async () => {
      const res = await api.get('/team-lead-dashboard/attendance', { params: scopeParams(args) })
      return res.data.data
    },
  })
}

export function useTeamMeetings(args: ScopeArgs) {
  return useQuery<MeetingDTO[]>({
    queryKey: ['team-lead-dashboard', 'meetings', ...scopeKey(args)],
    enabled: Boolean(args.teamId),
    queryFn: async () => {
      const res = await api.get('/team-lead-dashboard/meetings', { params: scopeParams(args) })
      return res.data.data
    },
  })
}

export function useUpdateTaskStatus() {
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      api.patch(`/tasks/${id}/status`, { status }),
  })
}
