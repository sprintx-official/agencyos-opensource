import type { Prisma, TaskPriority } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import {
  activeProjectTaskFilter,
  taskAccessFilter,
  taskInclude,
  type ListTasksCtx,
} from './tasks.service'
import { buildKanbanTaskOrderBy } from './tasks.sort'
import { accountTaskWhere } from './tasks.account-scope'

interface ListKanbanTasksFilters {
  assignedToIds?: string[]
  accountId?: string
  projectIds?: string[]
  priorities?: string[]
  statuses?: string[]
  columns?: string[]
  search?: string
  sortBy?: string
  sortOrder?: string
  offset?: number
  limit?: number
  clientProjectIds?: readonly string[]
  showCompletedProjects?: boolean
}

const TASK_STATUSES = ['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE'] as const

export async function listKanbanTasks(ctx: ListTasksCtx, filters: ListKanbanTasksFilters) {
  const requestedColumns = (filters.columns?.length ? filters.columns : TASK_STATUSES).filter(
    (s): s is (typeof TASK_STATUSES)[number] => (TASK_STATUSES as readonly string[]).includes(s),
  )
  const allowedStatuses = new Set(
    (filters.statuses?.length ? filters.statuses : TASK_STATUSES).filter((s) =>
      (TASK_STATUSES as readonly string[]).includes(s),
    ),
  )
  const columns = requestedColumns.filter((s) => allowedStatuses.has(s))
  const limit = Math.min(Math.max(filters.limit ?? 30, 1), 100)
  const offset = Math.max(filters.offset ?? 0, 0)

  const and: Prisma.TaskWhereInput[] = [
    activeProjectTaskFilter(),
    ctx.role === 'CLIENT'
      ? { projectId: { in: [...(filters.clientProjectIds ?? [])] } }
      : taskAccessFilter(ctx.userId, ctx.role),
  ]
  const baseWhere: Prisma.TaskWhereInput = { deletedAt: null, AND: and }

  if (filters.assignedToIds?.length) baseWhere.assignedToId = { in: filters.assignedToIds }
  if (filters.projectIds?.length) baseWhere.projectId = { in: filters.projectIds }
  if (filters.accountId) and.push(accountTaskWhere(filters.accountId))
  if (filters.priorities?.length) baseWhere.priority = { in: filters.priorities as TaskPriority[] }
  if (filters.search?.trim()) {
    baseWhere.title = { contains: filters.search.trim(), mode: 'insensitive' }
  }
  if (!filters.projectIds?.length && !filters.showCompletedProjects) {
    and.push({
      OR: [{ projectId: null }, { project: { status: { not: 'COMPLETED' } } }],
    })
  }

  const entries = await Promise.all(
    columns.map(async (status) => {
      const where = { ...baseWhere, status }
      const orderBy = buildKanbanTaskOrderBy(status, filters.sortBy, filters.sortOrder)
      const [tasks, total] = await Promise.all([
        prisma.task.findMany({
          where,
          include: taskInclude,
          orderBy,
          skip: offset,
          take: limit,
        }),
        prisma.task.count({ where }),
      ])

      return [
        status,
        {
          tasks,
          pagination: {
            offset,
            limit,
            total,
            hasMore: offset + tasks.length < total,
            nextOffset: offset + tasks.length,
          },
        },
      ] as const
    }),
  )

  return Object.fromEntries(entries)
}
