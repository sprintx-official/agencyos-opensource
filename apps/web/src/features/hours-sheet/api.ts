import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/shared/lib/api'
import type { WeeklyHoursResponse, HoursSheetShareInfo, ShareableUser } from '@agencyos/types'

export function useWeeklyHours(
  userId: string | undefined,
  weekStart: string,
  options?: { projectId?: string; accountId?: string },
) {
  const endpoint = userId ? `/hours-sheet/user/${userId}` : '/hours-sheet/me'
  const params = new URLSearchParams({ weekStart })
  if (options?.projectId) params.set('projectId', options.projectId)
  if (options?.accountId) params.set('accountId', options.accountId)

  return useQuery<WeeklyHoursResponse>({
    queryKey: ['hours-sheet', userId || 'me', weekStart, options?.projectId, options?.accountId],
    queryFn: async () => {
      const { data } = await api.get(`${endpoint}?${params}`)
      return data.data
    },
  })
}

export function useViewableUsers() {
  return useQuery<ShareableUser[]>({
    queryKey: ['hours-sheet', 'viewable-users'],
    queryFn: async () => {
      const { data } = await api.get('/hours-sheet/viewable-users')
      return data.data
    },
  })
}

export function useHoursShares() {
  return useQuery<HoursSheetShareInfo[]>({
    queryKey: ['hours-sheet', 'shares'],
    queryFn: async () => {
      const { data } = await api.get('/hours-sheet/shares')
      return data.data
    },
  })
}

export function useCreateShares() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (body: { grantedToId: string; subjectUserIds: string[] }) => {
      const { data } = await api.post('/hours-sheet/shares', body)
      return data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['hours-sheet', 'shares'] })
    },
  })
}

export function useDeleteShare() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (shareId: string) => {
      await api.delete(`/hours-sheet/shares/${shareId}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['hours-sheet', 'shares'] })
    },
  })
}

export function useExportHours() {
  return useMutation({
    mutationFn: async (v: { weekStart: string; weekEnd: string; userId?: string }) => {
      const params = new URLSearchParams({ weekStart: v.weekStart, weekEnd: v.weekEnd })
      if (v.userId) params.set('userId', v.userId)
      const response = await api.get(`/hours-sheet/export?${params}`, { responseType: 'blob' })
      return new Blob([response.data], { type: 'text/csv' })
    },
  })
}
