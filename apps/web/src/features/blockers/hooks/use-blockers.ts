import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { api } from '@/shared/lib/api'
import type {
  AccountRef,
  BlockerDeliverableOption,
  BlockerInfo,
  ProjectOption,
  UserInfo,
} from '../types'

function unwrapList<T>(raw: unknown): T[] {
  if (Array.isArray(raw)) return raw as T[]
  const inner = (raw as { data?: unknown } | null | undefined)?.data
  return Array.isArray(inner) ? (inner as T[]) : []
}

export function useBlocker(blockerId: string | undefined) {
  return useQuery({
    queryKey: ['blocker', blockerId],
    queryFn: () => api.get(`/blockers/${blockerId}`).then((r) => r.data.data as BlockerInfo),
    enabled: !!blockerId,
  })
}

export function useBlockersList(params: Record<string, string>) {
  return useQuery({
    queryKey: [
      'blockers',
      params.assignedToId ?? '',
      params.assignedToTeamId ?? '',
      params.projectId ?? '',
      params.status ?? '',
    ],
    queryFn: async () => {
      const res = await api.get('/blockers', { params })
      return res.data as { data: BlockerInfo[] }
    },
  })
}

export function useBlockerUsers(enabled = true) {
  return useQuery<UserInfo[]>({
    queryKey: ['users'],
    queryFn: async () => {
      const res = await api.get('/users')
      return res.data.data
    },
    enabled,
  })
}

export function useBlockerProjects() {
  return useQuery({
    queryKey: ['projects', 'blocker-options'],
    queryFn: async () => {
      const res = await api.get('/projects')
      return unwrapList<ProjectOption>(res.data)
    },
  })
}

export function useBlockerAccounts(enabled = true) {
  return useQuery({
    queryKey: ['accounts', 'blocker-options'],
    queryFn: async () => {
      const res = await api.get('/accounts/options')
      return unwrapList<AccountRef>(res.data)
    },
    enabled,
  })
}

export function useBlockerDeliverableOptions() {
  return useQuery({
    queryKey: ['blockers', 'deliverable-options'],
    queryFn: async () => {
      const res = await api.get('/blockers/deliverable-options')
      return unwrapList<BlockerDeliverableOption>(res.data)
    },
  })
}

export function useBlockerStats(projectId?: string) {
  return useQuery({
    queryKey: ['blockers', 'stats', projectId ?? ''],
    queryFn: async () => {
      const res = await api.get('/blockers/stats', {
        params: projectId ? { projectId } : {},
      })
      return res.data.data as { avgResolutionMs: number | null; resolvedCount: number }
    },
  })
}

export function useBlockerActivity(blockerId: string) {
  return useQuery({
    queryKey: ['blocker-activity', blockerId],
    queryFn: async () => {
      const res = await api.get('/activity', {
        params: { entityType: 'BLOCKER', entityId: blockerId },
      })
      return unwrapList<BlockerActivityEntry>(res.data)
    },
  })
}

interface BlockerActivityEntry {
  id: string
  action: string
  description: string | null
  createdAt: string
  user?: { id: string; firstName: string; lastName: string; avatarUrl?: string | null } | null
}

export function useDeleteBlocker(onDeleted?: () => void) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api.delete(`/blockers/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['blockers'] })
      toast.success('Blocker deleted')
      onDeleted?.()
    },
    onError: () => toast.error('Failed to delete blocker'),
  })
}

export function useCreateBlocker(onDone: () => void) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: unknown) => api.post('/blockers', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['blockers'] })
      toast.success('Blocker reported')
      onDone()
    },
    onError: () => toast.error('Failed to report blocker'),
  })
}

export function useEditBlocker(blockerId: string | undefined, onDone: () => void) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: unknown) => api.put(`/blockers/${blockerId}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['blockers'] })
      toast.success('Blocker updated')
      onDone()
    },
    onError: () => toast.error('Failed to update blocker'),
  })
}

export function useSaveBlockerFields(blockerId: string | undefined) {
  return useMutation({
    mutationFn: (fields: Record<string, unknown>) => api.put(`/blockers/${blockerId}`, fields),
  })
}

export function useUpdateBlockerStatus() {
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      api.patch(`/blockers/${id}/status`, { status }),
  })
}

export function useOptimisticBlockerStatus(
  blockerId: string,
  filterKeys: readonly string[],
  onSettled: () => void,
) {
  const queryClient = useQueryClient()
  const queryKey = ['blockers', ...filterKeys] as const

  return useMutation({
    mutationFn: (status: string) => api.patch(`/blockers/${blockerId}/status`, { status }),
    onMutate: async (status: string) => {
      await queryClient.cancelQueries({ queryKey })
      const previous = queryClient.getQueryData(queryKey)
      queryClient.setQueryData(queryKey, (old: { data: BlockerInfo[] } | undefined) => {
        if (!old) return old
        return {
          ...old,
          data: old.data.map((b) => (b.id === blockerId ? { ...b, status } : b)),
        }
      })
      return { previous }
    },
    onError: (_err, _status, context) => {
      if (context?.previous) queryClient.setQueryData(queryKey, context.previous)
      toast.error('Failed to update blocker status')
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['blockers'] })
      onSettled()
    },
  })
}
