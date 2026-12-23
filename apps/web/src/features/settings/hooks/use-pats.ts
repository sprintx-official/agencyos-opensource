import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { createPat, listPatActivity, listPats, revokePat, type CreatePatPayload } from '../api'

const KEY = ['personal-access-tokens'] as const

export function usePats() {
  return useQuery({
    queryKey: KEY,
    queryFn: listPats,
  })
}

export function useCreatePat() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: CreatePatPayload) => createPat(payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: KEY })
    },
    onError: (err: unknown) => {
      const msg = err instanceof Error ? err.message : 'Failed to create token'
      toast.error(msg)
    },
  })
}

export function usePatActivity(patId: string | null) {
  return useQuery({
    queryKey: ['personal-access-tokens', patId, 'activity'],
    queryFn: () => listPatActivity(patId!),
    enabled: !!patId,
    refetchInterval: 5000,
  })
}

export function useRevokePat() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => revokePat(id),
    onSuccess: () => {
      toast.success('Token revoked')
      void qc.invalidateQueries({ queryKey: KEY })
    },
    onError: () => toast.error('Failed to revoke token'),
  })
}
