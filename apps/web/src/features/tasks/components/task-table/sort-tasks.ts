import type { TaskInfo, TaskPriority, TaskStatus } from '@agencyos/types'
import { taskDurationMs } from '../../task-duration'

export type TaskSortView = 'list' | 'kanban'
export type TaskSort = { by: string; order: 'asc' | 'desc' }
export type TaskSortOption = { value: string; label: string }

const STATUS_ORDER: Record<TaskStatus, number> = {
  TODO: 0,
  IN_PROGRESS: 1,
  IN_REVIEW: 2,
  DONE: 3,
}

const PRIORITY_ORDER: Record<TaskPriority, number> = {
  HIGH: 0,
  MEDIUM: 1,
  LOW: 2,
}

const GETTERS: Record<string, (t: TaskInfo) => string | number | null> = {
  title: (t) => (t.title || '').toLowerCase(),
  status: (t) => STATUS_ORDER[t.status],
  priority: (t) => PRIORITY_ORDER[t.priority],
  project: (t) => t.project?.name.toLowerCase() ?? null,
  account: (t) => t.account?.name.toLowerCase() ?? null,
  dueDate: (t) => t.dueDate,
  assignee: (t) =>
    t.assignedTo ? `${t.assignedTo.firstName} ${t.assignedTo.lastName}`.toLowerCase() : null,
  createdAt: (t) => t.createdAt,
  updatedAt: (t) => t.updatedAt,
  duration: (t) => taskDurationMs(t),
}

export const TASK_DEFAULT_SORT: TaskSort = { by: 'relevance', order: 'asc' }

const TASK_SORT_OPTIONS: TaskSortOption[] = [
  { value: 'relevance', label: 'Relevance' },
  { value: 'dueDate', label: 'Due date' },
  { value: 'priority', label: 'Priority' },
  { value: 'title', label: 'Title' },
  { value: 'assignee', label: 'Assignee' },
  { value: 'project', label: 'Project' },
  { value: 'account', label: 'Account' },
  { value: 'createdAt', label: 'Created' },
  { value: 'duration', label: 'Duration' },
  { value: 'updatedAt', label: 'Last updated' },
  { value: 'status', label: 'Status' },
]

export function getTaskSortOptions(view: TaskSortView): TaskSortOption[] {
  if (view === 'list') return TASK_SORT_OPTIONS
  return TASK_SORT_OPTIONS.filter((option) => option.value !== 'status')
}

export function normalizeTaskSortForView(sort: TaskSort, view: TaskSortView): TaskSort {
  if (view === 'kanban' && sort.by === 'status') return TASK_DEFAULT_SORT
  return sort
}

export function sortTasks(tasks: TaskInfo[], by: string, order: 'asc' | 'desc'): TaskInfo[] {
  const get = GETTERS[by] ?? GETTERS.dueDate
  return [...tasks].sort((a, b) => {
    const av = get(a)
    const bv = get(b)
    if (av === null && bv === null) return 0
    if (av === null) return 1
    if (bv === null) return -1
    if (av < bv) return order === 'asc' ? -1 : 1
    if (av > bv) return order === 'asc' ? 1 : -1
    return 0
  })
}
