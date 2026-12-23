import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { UserSummary } from '@agencyos/types'
import { api, extractErrorMessage } from '@/shared/lib/api'

export function useAttendanceTracking() {
  return useQuery<UserSummary[]>({
    queryKey: ['attendance', 'tracking'],
    queryFn: async () => (await api.get('/attendance/tracking')).data.data,
  })
}

export function useUpdateAttendanceTracking() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ userId, attendanceTracked }: { userId: string; attendanceTracked: boolean }) =>
      api.patch(`/attendance/tracking/${userId}`, { attendanceTracked }),
    onSuccess: (_, { attendanceTracked }) => {
      void client.invalidateQueries({ queryKey: ['attendance'] })
      void client.invalidateQueries({ queryKey: ['users'] })
      toast.success(
        attendanceTracked ? 'Attendance tracking enabled' : 'Employee hidden from team attendance',
      )
    },
    onError: (error) =>
      toast.error(extractErrorMessage(error, 'Could not save attendance preference')),
  })
}
