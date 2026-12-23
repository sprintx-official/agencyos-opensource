import { useMutation, useQuery } from '@tanstack/react-query'
import type { UseMutationOptions } from '@tanstack/react-query'
import { api } from '@/shared/lib/api'

export interface TimeEntryInfo {
  id: string
  hours: number
  date: string
  description: string | null
  user: { id: string; firstName: string; lastName: string }
}

export interface TimeEntryBody {
  hours: number
  date: string
  description: string
}

export function useTimeEntries(projectId: string, deliverableId: string) {
  return useQuery<{ data: TimeEntryInfo[] }>({
    queryKey: ['time-entries', deliverableId],
    queryFn: async () => {
      const res = await api.get(`/projects/${projectId}/deliverables/${deliverableId}/time-entries`)
      return res.data
    },
  })
}

export function useCreateTimeEntry(
  projectId: string,
  deliverableId: string,
  options?: UseMutationOptions<void, Error, TimeEntryBody>,
) {
  return useMutation({
    mutationFn: async (body: TimeEntryBody) => {
      await api.post(`/projects/${projectId}/deliverables/${deliverableId}/time-entries`, body)
    },
    ...options,
  })
}

export function useUpdateTimeEntry(
  projectId: string,
  deliverableId: string,
  options?: UseMutationOptions<void, Error, { id: string; body: TimeEntryBody }>,
) {
  return useMutation({
    mutationFn: async ({ id, body }: { id: string; body: TimeEntryBody }) => {
      await api.put(`/projects/${projectId}/deliverables/${deliverableId}/time-entries/${id}`, body)
    },
    ...options,
  })
}

export function useDeleteTimeEntry(
  projectId: string,
  deliverableId: string,
  options?: UseMutationOptions<void, Error, string>,
) {
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/projects/${projectId}/deliverables/${deliverableId}/time-entries/${id}`)
    },
    ...options,
  })
}
