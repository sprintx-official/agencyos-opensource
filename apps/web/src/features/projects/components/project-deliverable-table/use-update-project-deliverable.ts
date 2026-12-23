import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { api } from '@/shared/lib/api'
import type { Project } from '@agencyos/types'

interface Vars {
  id: string
  data: Record<string, unknown>
}

export function useUpdateProjectDeliverable(projectId: string) {
  const qc = useQueryClient()
  const queryKey = ['projects', projectId] as const

  return useMutation({
    mutationFn: async ({ id, data }: Vars) => {
      const res = await api.put(`/projects/${projectId}/deliverables/${id}`, data)
      return res.data.data
    },
    onMutate: async ({ id, data }) => {
      await qc.cancelQueries({ queryKey })
      const previous = qc.getQueryData<Project>(queryKey)
      qc.setQueryData<Project | undefined>(queryKey, (old) => {
        if (!old?.deliverables) return old
        return {
          ...old,
          deliverables: old.deliverables.map((d) => (d.id === id ? { ...d, ...data } : d)),
        }
      })
      return { previous }
    },
    onError: (err: unknown, _vars, ctx) => {
      if (ctx?.previous) qc.setQueryData(queryKey, ctx.previous)
      const message =
        (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error
          ?.message ?? 'Failed to update deliverable'
      toast.error(message)
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey })
    },
  })
}
