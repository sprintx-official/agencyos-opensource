import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { AttendanceHoliday } from '@agencyos/types'
import { api, extractErrorMessage } from '@/shared/lib/api'

export function useHolidays() {
  return useQuery<AttendanceHoliday[]>({
    queryKey: ['holidays'],
    queryFn: async () => (await api.get('/attendance/holidays')).data.data,
  })
}

export function useHolidayMutation() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({
      id,
      body,
      remove,
    }: {
      id?: string
      body?: Record<string, unknown>
      remove?: boolean
    }) =>
      remove
        ? api.delete(`/attendance/holidays/${id}`)
        : id
          ? api.patch(`/attendance/holidays/${id}`, body)
          : api.post('/attendance/holidays', body),
    onSuccess: (_, { remove, id }) => {
      void client.invalidateQueries({ queryKey: ['holidays'] })
      void client.invalidateQueries({ queryKey: ['attendance'] })
      toast.success(remove ? 'Holiday deleted' : id ? 'Holiday updated' : 'Holiday added')
    },
    onError: (error) => toast.error(extractErrorMessage(error, 'Could not save holiday')),
  })
}
