import { useMutation, useQueryClient, type QueryKey } from '@tanstack/react-query'
import { toast } from 'sonner'
import { api } from '@/shared/lib/api'
import type { BlockerInfo } from '@agencyos/types'

interface Vars {
  id: string
  data: Record<string, unknown>
}

type BlockersListResponse = { data: BlockerInfo[] }

function isBlockersListShape(value: unknown): value is BlockersListResponse {
  if (!value || typeof value !== 'object') return false
  const data = (value as { data?: unknown }).data
  if (!Array.isArray(data)) return false
  if (data.length === 0) return true
  const first = data[0] as Record<string, unknown> | null | undefined
  return !!first && typeof first === 'object' && 'status' in first && 'assignedToId' in first
}

function patchCachedEntry(cached: unknown, id: string, data: Record<string, unknown>): unknown {
  if (!isBlockersListShape(cached)) return cached
  return {
    ...cached,
    data: cached.data.map((b) => (b.id === id ? { ...b, ...data } : b)),
  }
}

export function useUpdateBlocker() {
  const qc = useQueryClient()
  const predicate = (q: { queryKey: QueryKey }) =>
    Array.isArray(q.queryKey) && q.queryKey[0] === 'blockers'

  return useMutation({
    mutationFn: async ({ id, data }: Vars) => {
      const res = await api.put(`/blockers/${id}`, data)
      return res.data.data as BlockerInfo
    },
    onMutate: async ({ id, data }) => {
      await qc.cancelQueries({ predicate })
      const previous = qc.getQueriesData({ predicate }) as Array<[QueryKey, unknown]>
      for (const [key, value] of previous) {
        qc.setQueryData(key, patchCachedEntry(value, id, data))
      }
      return { previous }
    },
    onError: (err: unknown, _vars, ctx) => {
      if (ctx?.previous) {
        for (const [key, value] of ctx.previous) {
          qc.setQueryData(key, value)
        }
      }
      const message =
        (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error
          ?.message ?? 'Failed to update blocker'
      toast.error(message)
    },
    onSettled: () => {
      qc.invalidateQueries({ predicate })
    },
  })
}
