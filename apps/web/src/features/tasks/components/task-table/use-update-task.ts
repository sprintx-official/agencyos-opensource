import { useMutation, useQueryClient, type QueryKey } from '@tanstack/react-query'
import { toast } from 'sonner'
import { updateTask } from '../../api'
import type { TaskInfo } from '@agencyos/types'

interface Vars {
  id: string
  data: Record<string, unknown>
}

interface TasksCache {
  data: TaskInfo[]
}

// The tasks workspace uses two query-key shapes: ['tasks'] for the top-level
// list and ['tasks', projectId] for the embedded project tab. The predicate
// updates every cached entry so the hook works regardless of which one is
// mounted, including both at once.
const tasksPredicate = (q: { queryKey: QueryKey }) => q.queryKey[0] === 'tasks'

export function useUpdateTask() {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: Vars) => {
      const res = await updateTask(id, data)
      return res.data.data
    },
    onMutate: async ({ id, data }) => {
      await qc.cancelQueries({ predicate: tasksPredicate })
      const snapshots = qc.getQueriesData<TasksCache>({ predicate: tasksPredicate })
      for (const [key, value] of snapshots) {
        if (!value?.data) continue
        qc.setQueryData<TasksCache>(key, {
          ...value,
          data: value.data.map((t) => (t.id === id ? ({ ...t, ...data } as TaskInfo) : t)),
        })
      }
      return { previous: snapshots }
    },
    onError: (err: unknown, _vars, ctx) => {
      if (ctx?.previous) {
        for (const [key, value] of ctx.previous) {
          qc.setQueryData(key, value)
        }
      }
      const message =
        (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error
          ?.message ?? 'Failed to update task'
      toast.error(message)
    },
    onSettled: () => {
      qc.invalidateQueries({ predicate: tasksPredicate })
    },
  })
}
