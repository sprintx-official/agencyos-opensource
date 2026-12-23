import { useMutation, useQuery } from '@tanstack/react-query'
import type { UseMutationOptions } from '@tanstack/react-query'
import { api } from '@/shared/lib/api'
import type { TaskStatus, TaskPriority, TaskType, UserSummary } from '@agencyos/types'

export interface DeliverableTask {
  id: string
  title: string
  description: string | null
  status: TaskStatus
  priority: TaskPriority
  type: TaskType
  dueDate: string | null
  assignedTo: UserSummary | null
}

export function useDeliverableTasks(deliverableId: string) {
  return useQuery({
    queryKey: ['tasks', { deliverableId }],
    queryFn: async () => {
      const res = await api.get('/tasks', { params: { deliverableId } })
      return res.data.data as DeliverableTask[]
    },
  })
}

export function useCreateDeliverableTask(
  scope: { projectId: string; deliverableId: string; assignedToId: string | undefined },
  options?: UseMutationOptions<DeliverableTask, Error, void>,
) {
  return useMutation({
    mutationFn: async () => {
      const res = await api.post('/tasks', {
        title: 'Untitled Task',
        assignedToId: scope.assignedToId,
        projectId: scope.projectId,
        deliverableId: scope.deliverableId,
      })
      return res.data.data as DeliverableTask
    },
    ...options,
  })
}

export function useSetTaskStatus(
  options?: UseMutationOptions<void, Error, { id: string; status: string }>,
) {
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      await api.patch(`/tasks/${id}/status`, { status })
    },
    ...options,
  })
}

export function useDeleteTask(options?: UseMutationOptions<void, Error, string>) {
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/tasks/${id}`)
    },
    ...options,
  })
}
