import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { api } from '@/shared/lib/api'
import type { DeliverableListRow } from '@agencyos/types'

interface PaginationInfo {
  page: number
  limit: number
  total: number
  totalPages: number
}

interface DeliverablesQueryArgs {
  encodedFilters: string
  search?: string
  sort?: string
  order?: 'asc' | 'desc'
  page?: number
  limit?: number
}

interface DeliverablesQueryResult {
  deliverables: DeliverableListRow[]
  pagination: PaginationInfo
}

export function useDeliverablesQuery(args: DeliverablesQueryArgs, enabled = true) {
  return useQuery<DeliverablesQueryResult>({
    queryKey: ['deliverables-list', args],
    enabled,
    queryFn: async () => {
      const params = new URLSearchParams()
      if (args.encodedFilters) params.set('f', args.encodedFilters)
      if (args.search) params.set('search', args.search)
      if (args.sort) params.set('sort', args.sort)
      if (args.order) params.set('order', args.order)
      params.set('page', String(args.page || 1))
      params.set('limit', String(args.limit || 50))
      const res = await api.get(`/deliverables?${params.toString()}`)
      return {
        deliverables: res.data.data as DeliverableListRow[],
        pagination: res.data.pagination as PaginationInfo,
      }
    },
  })
}

interface UpdateVars {
  id: string
  projectId: string
  data: Record<string, unknown>
}

// Inline edits reuse the per-project deliverable PUT endpoint. Each list row
// carries its projectId. Optimistically patches every cached deliverables-list
// page so the edit shows immediately; rolls back + toasts on failure.
export function useUpdateDeliverable() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, projectId, data }: UpdateVars) => {
      const res = await api.put(`/projects/${projectId}/deliverables/${id}`, data)
      return res.data.data as DeliverableListRow
    },
    onMutate: async ({ id, data }: UpdateVars) => {
      await qc.cancelQueries({ queryKey: ['deliverables-list'] })
      const snapshots = qc.getQueriesData<DeliverablesQueryResult>({
        queryKey: ['deliverables-list'],
      })
      for (const [key, value] of snapshots) {
        if (!value) continue
        qc.setQueryData<DeliverablesQueryResult>(key, {
          ...value,
          deliverables: value.deliverables.map((d) =>
            d.id === id ? ({ ...d, ...data } as DeliverableListRow) : d,
          ),
        })
      }
      return { snapshots }
    },
    onError: (err: unknown, _vars, ctx) => {
      if (ctx?.snapshots) {
        for (const [key, value] of ctx.snapshots) qc.setQueryData(key, value)
      }
      const message =
        (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error
          ?.message ?? 'Failed to update deliverable'
      toast.error(message)
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['deliverables-list'] })
    },
  })
}
