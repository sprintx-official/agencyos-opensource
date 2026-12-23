import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { LostReason, OpportunityInfo, User } from '@agencyos/types'
import { api } from '@/shared/lib/api'

export function useBdUsers() {
  return useQuery<User[]>({
    queryKey: ['users', 'assignable'],
    queryFn: async () => {
      const res = await api.get('/users', {
        params: { role: ['BD', 'BD_MANAGER', 'OWNER'] },
        paramsSerializer: { indexes: null },
      })
      return res.data.data
    },
  })
}

export function useAccountRowMutations(invalidate: () => void) {
  const fieldUpdate = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Record<string, unknown> }) => {
      await api.put(`/accounts/${id}`, data)
    },
    onSuccess: invalidate,
    onError: () => toast.error('Failed to update account'),
  })

  const remove = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/accounts/${id}`)
    },
    onSuccess: () => {
      invalidate()
      toast.success('Account deleted')
    },
    onError: () => toast.error('Failed to delete account'),
  })

  return { fieldUpdate, remove }
}

export function useOpportunityRowMutations(invalidate: () => void) {
  const fieldUpdate = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Record<string, unknown> }) => {
      await api.put(`/opportunities/${id}`, data)
    },
    onSuccess: invalidate,
    onError: () => toast.error('Failed to update opportunity'),
  })

  const status = useMutation({
    mutationFn: async (v: {
      id: string
      status: string
      lostReason?: LostReason | null
      lostNote?: string | null
    }) => {
      await api.patch(`/opportunities/${v.id}/status`, {
        status: v.status,
        lostReason: v.lostReason,
        lostNote: v.lostNote,
      })
    },
    onSuccess: invalidate,
    onError: () => toast.error('Failed to update status'),
  })

  const remove = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/opportunities/${id}`)
    },
    onSuccess: () => {
      invalidate()
      toast.success('Opportunity deleted')
    },
    onError: () => toast.error('Failed to delete opportunity'),
  })

  return { fieldUpdate, status, remove }
}

export function useOpportunityDetail(id: string) {
  return useQuery<OpportunityInfo>({
    queryKey: ['opportunities', id],
    queryFn: async () => {
      const res = await api.get(`/opportunities/${id}`)
      return res.data.data as OpportunityInfo
    },
  })
}

export function useOpportunityDetailStatus(id: string, invalidateKeys: string[]) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id: oppId, status }: { id: string; status: string }) =>
      api.patch(`/opportunities/${oppId}/status`, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['opportunities', id] })
      for (const key of invalidateKeys) queryClient.invalidateQueries({ queryKey: [key] })
    },
    onError: () => toast.error('Failed to update status'),
  })
}
