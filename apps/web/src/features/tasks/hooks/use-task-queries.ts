import { canListAccounts } from '@/shared/lib/role-access'
import { useAuthStore } from '@/shared/lib/auth'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { TaskType } from '@agencyos/types'
import { useTimerStore } from '@/features/tasks/hooks/timer-store'
import {
  deleteTask,
  fetchAccountOptions,
  fetchAccounts,
  fetchKanbanPage,
  fetchPickerFiles,
  fetchProjectOptions,
  fetchProjects,
  fetchTask,
  fetchTaskAssignableUsers,
  fetchTaskResponse,
  fetchTasks,
} from '../api'
import type { TaskSort } from '../components/task-table/sort-tasks'

const FIVE_MINUTES = 5 * 60 * 1000

export function useTaskQuery(taskId: string | undefined) {
  return useQuery({
    queryKey: ['task', taskId],
    queryFn: () => fetchTask(taskId as string),
    enabled: !!taskId,
  })
}

interface TasksListArgs {
  projectId?: string
  accountId?: string
  assignedToId?: string
  search: string
  meUserId?: string | null
  sort: TaskSort
  lockedType?: TaskType
  enabled: boolean
}

export function useTasksListQuery(args: TasksListArgs) {
  const { projectId, accountId, assignedToId, search, meUserId, sort, lockedType, enabled } = args
  return useQuery({
    queryKey: [
      'tasks',
      projectId ?? null,
      accountId ?? null,
      assignedToId ?? null,
      search || null,
      meUserId ?? null,
      sort.by,
      sort.order,
      lockedType ?? null,
    ],
    enabled,
    queryFn: () => {
      const params: Record<string, string> = {}
      if (projectId) params.projectId = projectId
      if (lockedType) params.type = lockedType
      if (accountId) params.accountId = accountId
      if (search) params.search = search
      if (assignedToId) params.assignedToId = assignedToId
      else if (meUserId) params.assignedToId = meUserId
      params.sortBy = sort.by
      params.sortOrder = sort.order
      return fetchTasks(params)
    },
  })
}

export function useKanbanQuery<T>(queryString: string, enabled: boolean) {
  return useQuery({
    queryKey: ['tasks', 'kanban', queryString],
    enabled,
    queryFn: () => fetchKanbanPage<T>(queryString),
  })
}

export function useKanbanPageMutation<T>() {
  return useMutation({ mutationFn: (queryString: string) => fetchKanbanPage<T>(queryString) })
}

export function useProjectsListQuery() {
  return useQuery({ queryKey: ['projects'], queryFn: fetchProjects })
}

export function useAccountsListQuery(enabled = true) {
  const role = useAuthStore((s) => s.user?.role)
  return useQuery({
    queryKey: ['accounts', 'select-options'],
    enabled: enabled && canListAccounts(role),
    queryFn: fetchAccounts,
  })
}

export function useProjectOptionsQuery(enabled = true) {
  return useQuery({
    queryKey: ['projects', 'options'],
    queryFn: fetchProjectOptions,
    staleTime: FIVE_MINUTES,
    enabled,
  })
}

export function useAccountOptionsQuery(enabled = true) {
  return useQuery({
    queryKey: ['accounts', 'options'],
    queryFn: fetchAccountOptions,
    staleTime: FIVE_MINUTES,
    enabled,
  })
}

export function useTaskAssignableUsersQuery() {
  return useQuery({
    queryKey: ['users', 'task-assignable'],
    staleTime: FIVE_MINUTES,
    queryFn: fetchTaskAssignableUsers,
  })
}

export function usePickerFilesQuery(projectId: string | null, accountId: string | null) {
  return useQuery({
    queryKey: ['picker-files', projectId, accountId],
    queryFn: () => {
      const params: Record<string, string> = {}
      if (projectId) params.projectId = projectId
      else if (accountId) params.accountId = accountId
      return fetchPickerFiles(params)
    },
  })
}

export function useActiveTimerTaskCheck(activeTaskId: string | null, enabled: boolean) {
  return useQuery({
    queryKey: ['active-timer-task-check', activeTaskId],
    queryFn: () => fetchTaskResponse(activeTaskId as string),
    enabled,
    retry: false,
    staleTime: 60_000,
  })
}

export function useDeleteTask(onDeleted?: () => void) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deleteTask(id),
    onSuccess: (_data, id) => {
      if (useTimerStore.getState().taskId === id) {
        useTimerStore.getState().reset()
      }
      queryClient.invalidateQueries({ queryKey: ['tasks'] })
      toast.success('Task deleted')
      onDeleted?.()
    },
    onError: () => toast.error('Failed to delete task'),
  })
}
