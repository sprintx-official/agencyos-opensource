import type { Prisma } from '@prisma/client'

const TASK_SORT_FIELDS = [
  'relevance',
  'dueDate',
  'priority',
  'title',
  'assignee',
  'project',
  'account',
  'createdAt',
  'updatedAt',
  'status',
] as const

type TaskSortBy = (typeof TASK_SORT_FIELDS)[number]
type TaskSortOrder = 'asc' | 'desc'

const DEFAULT_TASK_SORT = {
  sortBy: 'relevance',
  sortOrder: 'asc',
} satisfies { sortBy: TaskSortBy; sortOrder: TaskSortOrder }

export function normalizeTaskSort(
  sortBy?: string,
  sortOrder?: string,
): { sortBy: TaskSortBy; sortOrder: TaskSortOrder } {
  return {
    sortBy: isTaskSortBy(sortBy) ? sortBy : DEFAULT_TASK_SORT.sortBy,
    sortOrder: sortOrder === 'desc' ? 'desc' : DEFAULT_TASK_SORT.sortOrder,
  }
}

export function buildTaskOrderBy(
  sortBy?: string,
  sortOrder?: string,
): Prisma.TaskOrderByWithRelationInput[] {
  const normalized = normalizeTaskSort(sortBy, sortOrder)

  switch (normalized.sortBy) {
    case 'relevance':
      return withStableOrder({ dueDate: { sort: 'asc', nulls: 'last' } })
    case 'priority':
      return withStableOrder({ priority: normalized.sortOrder === 'asc' ? 'desc' : 'asc' })
    case 'title':
      return withStableOrder({ title: normalized.sortOrder })
    case 'assignee':
      return withStableOrder(
        { assignedTo: { firstName: normalized.sortOrder } },
        { assignedTo: { lastName: normalized.sortOrder } },
      )
    case 'project':
      return withStableOrder({ project: { name: normalized.sortOrder } })
    case 'account':
      return withStableOrder({ account: { name: normalized.sortOrder } })
    case 'createdAt':
      return [{ createdAt: normalized.sortOrder }, { id: 'asc' }]
    case 'updatedAt':
      return withStableOrder({ updatedAt: normalized.sortOrder })
    case 'status':
      return withStableOrder({ status: normalized.sortOrder })
    case 'dueDate':
      return withStableOrder({ dueDate: normalized.sortOrder })
    default:
      return withStableOrder({ dueDate: normalized.sortOrder })
  }
}

export function buildKanbanTaskOrderBy(
  status: string,
  sortBy?: string,
  sortOrder?: string,
): Prisma.TaskOrderByWithRelationInput[] {
  if (status !== 'DONE') return buildTaskOrderBy(sortBy, sortOrder)

  return [{ completedAt: { sort: 'desc', nulls: 'last' } }, { createdAt: 'desc' }, { id: 'asc' }]
}

function isTaskSortBy(value: string | undefined): value is TaskSortBy {
  return Boolean(value && TASK_SORT_FIELDS.includes(value as TaskSortBy))
}

function withStableOrder(
  ...entries: Prisma.TaskOrderByWithRelationInput[]
): Prisma.TaskOrderByWithRelationInput[] {
  return [...entries, { createdAt: 'desc' }, { id: 'asc' }]
}
