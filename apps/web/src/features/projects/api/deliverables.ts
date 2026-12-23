import { useMutation, useQuery } from '@tanstack/react-query'
import type { UseMutationOptions } from '@tanstack/react-query'
import { api } from '@/shared/lib/api'
import type { DeliverableDetailInfo } from '@agencyos/types'

export type DeliverablePayload = Record<string, unknown>

export interface DeliverableUpdateVars {
  id: string
  fields: DeliverablePayload
}

export interface ActivityEntry {
  id: string
  action: string
  description: string
  createdAt: string
  user: { id: string; firstName: string; lastName: string }
}

export interface SalesChannelOption {
  id: string
  name: string
  platform: string
}

export function useDeliverable(projectId: string | undefined, deliverableId: string | undefined) {
  return useQuery<DeliverableDetailInfo>({
    queryKey: ['deliverable', deliverableId],
    queryFn: async () => {
      const res = await api.get(`/projects/${projectId}/deliverables/${deliverableId}`)
      return res.data.data
    },
    enabled: !!projectId && !!deliverableId,
  })
}

export function useEntityActivity(entityType: string, entityId: string | undefined, limit: number) {
  return useQuery<{ data: ActivityEntry[] }>({
    queryKey: ['activity', { entityType, entityId }],
    queryFn: async () => {
      const res = await api.get('/activity', { params: { entityType, entityId, limit } })
      return res.data
    },
    enabled: !!entityId,
  })
}

export function useCreateDeliverable(
  projectId: string,
  options?: UseMutationOptions<void, Error, DeliverablePayload>,
) {
  return useMutation({
    mutationFn: async (payload: DeliverablePayload) => {
      await api.post(`/projects/${projectId}/deliverables`, payload)
    },
    ...options,
  })
}

export function useUpdateDeliverable<TContext = unknown>(
  projectId: string | undefined,
  options?: UseMutationOptions<void, Error, DeliverableUpdateVars, TContext>,
) {
  return useMutation<void, Error, DeliverableUpdateVars, TContext>({
    mutationFn: async ({ id, fields }) => {
      await api.put(`/projects/${projectId}/deliverables/${id}`, fields)
    },
    ...options,
  })
}

export function useDeleteDeliverable<TContext = unknown>(
  projectId: string,
  options?: UseMutationOptions<void, Error, string, TContext>,
) {
  return useMutation<void, Error, string, TContext>({
    mutationFn: async (deliverableId) => {
      await api.delete(`/projects/${projectId}/deliverables/${deliverableId}`)
    },
    ...options,
  })
}

export function useSalesChannels(enabled: boolean, limit?: number) {
  return useQuery<SalesChannelOption[]>({
    queryKey: limit ? ['sales-channels', limit] : ['sales-channels'],
    queryFn: async () => {
      const res = await api.get('/sales-channels', limit ? { params: { limit } } : undefined)
      return res.data.data
    },
    enabled,
  })
}

export function useSalesChannelSelectOptions() {
  return useQuery<{ id: string; name: string }[]>({
    queryKey: ['sales-channels', 'select-options'],
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const res = await api.get('/sales-channels', { params: { limit: 200 } })
      return res.data.data ?? res.data
    },
  })
}
