import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { api, extractErrorMessage } from '@/shared/lib/api'
import type { AdminApprovedLeaveInput, LeaveRequestDTO } from '@agencyos/types'
import type {
  AttendanceRecordDTO,
  AttendanceLocation,
  ChatAttendanceStatus,
  TeamDailyDTO,
  TeamWeeklyDTO,
  TeamMonthlyDTO,
  MyMonthlyAttendanceDTO,
  MyWeeklyAttendanceDTO,
  Shift,
  ShiftWithCount,
} from './types'

const ATT = ['attendance'] as const

export function useChatAttendanceStatus(userId?: string, enabled = true) {
  return useQuery<ChatAttendanceStatus | null>({
    queryKey: [...ATT, 'chat-status', userId],
    queryFn: async () => {
      const { data } = await api.get(`/attendance/users/${userId}/today-status`)
      return data.data.status
    },
    enabled: enabled && !!userId,
    staleTime: 30_000,
    refetchInterval: 30_000,
  })
}

export function useMyTodayAttendance() {
  return useQuery<AttendanceRecordDTO | null>({
    queryKey: [...ATT, 'me', 'today'],
    queryFn: async () => {
      const { data } = await api.get('/attendance/me/today')
      return data.data
    },
    staleTime: 30_000,
  })
}

export function useMyMonthlyAttendance(month: string) {
  return useQuery<MyMonthlyAttendanceDTO>({
    queryKey: [...ATT, 'me', 'month', month],
    queryFn: async () => {
      const { data } = await api.get(`/attendance/me/month?month=${month}`)
      return data.data
    },
    staleTime: 30_000,
  })
}

export function useMyWeeklyAttendance(weekStart: string) {
  return useQuery<MyWeeklyAttendanceDTO>({
    queryKey: [...ATT, 'me', 'week', weekStart],
    queryFn: async () => {
      const { data } = await api.get(`/attendance/me/week?weekStart=${weekStart}`)
      return data.data
    },
    staleTime: 30_000,
  })
}

export function useMyAttendanceByDate(date: string) {
  return useQuery<AttendanceRecordDTO | null>({
    queryKey: [...ATT, 'me', 'date', date],
    queryFn: async () => {
      const { data } = await api.get(`/attendance/me?date=${date}`)
      return data.data
    },
    staleTime: 30_000,
  })
}

export function useCheckIn() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (location: AttendanceLocation) => {
      const { data } = await api.post('/attendance/check-in', { location })
      return data.data as AttendanceRecordDTO
    },
    onSuccess: (data) => {
      qc.setQueryData([...ATT, 'me', 'today'], data)
      qc.invalidateQueries({ queryKey: ATT })
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Failed to check in')),
  })
}

export function useStartBreak() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const { data } = await api.post('/attendance/break/start')
      return data.data as AttendanceRecordDTO
    },
    onSuccess: (data) => {
      qc.setQueryData([...ATT, 'me', 'today'], data)
      qc.invalidateQueries({ queryKey: ATT })
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Failed to start break')),
  })
}

export function useEndBreak() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (location: AttendanceLocation) => {
      const { data } = await api.post('/attendance/break/end', { location })
      return data.data as AttendanceRecordDTO
    },
    onSuccess: (data) => {
      qc.setQueryData([...ATT, 'me', 'today'], data)
      qc.invalidateQueries({ queryKey: ATT })
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Failed to end break')),
  })
}

export function useCheckOut() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const { data } = await api.post('/attendance/check-out')
      return data.data as AttendanceRecordDTO
    },
    onSuccess: (data) => {
      qc.setQueryData([...ATT, 'me', 'today'], data)
      qc.invalidateQueries({ queryKey: ATT })
    },
    onError: (err) => toast.error(extractErrorMessage(err, 'Failed to check out')),
  })
}

export function useTeamDaily(date: string) {
  return useQuery<TeamDailyDTO>({
    queryKey: [...ATT, 'team', 'daily', date],
    queryFn: async () => {
      const { data } = await api.get(`/attendance/team?date=${date}`)
      return data.data
    },
    refetchInterval: 30_000,
  })
}

export function useTeamWeekly(weekStart: string) {
  return useQuery<TeamWeeklyDTO>({
    queryKey: [...ATT, 'team', 'weekly', weekStart],
    queryFn: async () => {
      const { data } = await api.get(`/attendance/team/week?weekStart=${weekStart}`)
      return data.data
    },
  })
}

export function useTeamMonthly(month: string, userId?: string) {
  return useQuery<TeamMonthlyDTO>({
    queryKey: userId
      ? [...ATT, 'team', 'monthly', month, userId]
      : [...ATT, 'team', 'monthly', month],
    queryFn: async () => {
      const filter = userId ? `&userId=${encodeURIComponent(userId)}` : ''
      const { data } = await api.get(`/attendance/team/month?month=${month}${filter}`)
      return data.data
    },
  })
}

export function useSetCheckoutTime() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (vars: { id: string; checkedOutAt: string; note?: string | null }) => {
      const { data } = await api.patch(`/attendance/${vars.id}`, {
        checkedOutAt: vars.checkedOutAt,
        note: vars.note ?? null,
      })
      return data.data as AttendanceRecordDTO
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ATT }),
  })
}

export function usePatchSegment() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (vars: {
      recordId: string
      segmentId: string
      patch: { location?: AttendanceLocation; startedAt?: string; endedAt?: string | null }
    }) => {
      const { data } = await api.patch(
        `/attendance/${vars.recordId}/segments/${vars.segmentId}`,
        vars.patch,
      )
      return data.data as AttendanceRecordDTO
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ATT }),
  })
}

export function usePatchBreak() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (vars: {
      recordId: string
      breakId: string
      patch: { startedAt?: string; endedAt?: string | null }
    }) => {
      const { data } = await api.patch(
        `/attendance/${vars.recordId}/breaks/${vars.breakId}`,
        vars.patch,
      )
      return data.data as AttendanceRecordDTO
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ATT }),
  })
}

export function useCreateBreak() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (vars: { recordId: string; startedAt: string; endedAt: string }) => {
      const { data } = await api.post(`/attendance/${vars.recordId}/breaks`, {
        startedAt: vars.startedAt,
        endedAt: vars.endedAt,
      })
      return data.data as AttendanceRecordDTO
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ATT }),
  })
}

export function useMarkNoShow() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await api.post(`/attendance/${id}/no-show`)
      return data.data as AttendanceRecordDTO
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ATT }),
  })
}

export function useApprovedLeaveForDate(userId: string, date: string) {
  const params = new URLSearchParams({
    status: 'APPROVED',
    userId,
    from: date,
    to: date,
  })
  return useQuery<LeaveRequestDTO | null>({
    queryKey: ['leaves', 'admin', 'approved-for-date', userId, date],
    queryFn: async () => {
      const { data } = await api.get(`/leaves/requests?${params.toString()}`)
      return (data.data as LeaveRequestDTO[])[0] ?? null
    },
    enabled: Boolean(userId && date),
  })
}

export function useCreateApprovedLeave() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: AdminApprovedLeaveInput) => {
      const { data } = await api.post('/leaves/admin/approved', body)
      return data.data as LeaveRequestDTO
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ATT })
      qc.invalidateQueries({ queryKey: ['leaves'] })
    },
  })
}

export function useUpdateApprovedLeave() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (vars: { id: string; body: AdminApprovedLeaveInput }) => {
      const { data } = await api.patch(`/leaves/admin/approved/${vars.id}`, vars.body)
      return data.data as LeaveRequestDTO
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ATT })
      qc.invalidateQueries({ queryKey: ['leaves'] })
    },
  })
}

interface CreateAttendanceInput {
  userId: string
  date: string
  checkedInAt: string
  checkedOutAt?: string | null
  location: AttendanceLocation
}

export function useCreateAttendance() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: CreateAttendanceInput) => {
      const { data } = await api.post('/attendance/records', input)
      return data.data as AttendanceRecordDTO
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ATT }),
  })
}

export function useClearLeave() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/attendance/${id}/leave`)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ATT }),
  })
}

export type CreateShiftBody = Omit<Shift, 'id' | 'createdAt' | 'updatedAt'>
export type UpdateShiftBody = Partial<CreateShiftBody>

export const shiftsApi = {
  listActive: async (): Promise<Shift[]> => {
    const res = await api.get('/shifts')
    return res.data.data
  },
  listAllAdmin: async (): Promise<ShiftWithCount[]> => {
    const res = await api.get('/shifts/admin')
    return res.data.data
  },
  create: async (body: CreateShiftBody): Promise<Shift> => {
    const res = await api.post('/shifts', body)
    return res.data.data
  },
  update: async (id: string, body: UpdateShiftBody): Promise<Shift> => {
    const res = await api.patch(`/shifts/${id}`, body)
    return res.data.data
  },
  remove: async (id: string): Promise<void> => {
    await api.delete(`/shifts/${id}`)
  },
}

export const userShiftApi = {
  assign: async (userId: string, shiftId: string | null) => {
    const res = await api.patch(`/users/${userId}/shift`, { shiftId })
    return res.data.data
  },
  bulkAssign: async (userIds: string[], shiftId: string | null) => {
    const res = await api.post('/users/shift/bulk-assign', { userIds, shiftId })
    return res.data.data as { count: number }
  },
}
