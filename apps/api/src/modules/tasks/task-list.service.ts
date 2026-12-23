import type { Prisma } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { accountTaskWhere } from './tasks.account-scope'
import {
  activeProjectTaskFilter,
  taskAccessFilter,
  taskInclude,
  type ListTasksCtx,
} from './tasks.helpers'
import { buildTaskOrderBy, normalizeTaskSort } from './tasks.sort'
import { listTasksByRelevance } from './task-relevance'
import type { ListTasksFilters } from './tasks.types'

export async function listTasks(ctx: ListTasksCtx, filters: ListTasksFilters) {
  const { userId, role } = ctx
  const { status, projectId, accountId, deliverableId, priority, search, clientProjectIds } =
    filters

  const where: Prisma.TaskWhereInput & { AND: Prisma.TaskWhereInput[] } = {
    deletedAt: null,
    AND: [
      activeProjectTaskFilter(),
      role === 'CLIENT'
        ? { projectId: { in: [...(clientProjectIds ?? [])] } }
        : taskAccessFilter(userId, role),
    ],
  }

  if (status) where.status = status as Prisma.TaskWhereInput['status']
  if (filters.assignedToId) where.assignedToId = filters.assignedToId
  if (projectId) where.projectId = projectId
  if (accountId) where.AND.push(accountTaskWhere(accountId))
  if (deliverableId) where.deliverableId = deliverableId
  if (priority) where.priority = priority as Prisma.TaskWhereInput['priority']
  if (filters.type) where.type = filters.type as Prisma.TaskWhereInput['type']
  if (search && search.trim()) {
    where.title = { contains: search.trim(), mode: 'insensitive' }
  }

  const page = filters.page ?? 1
  const limit = Math.min(filters.limit ?? 500, 500)
  const skip = (page - 1) * limit
  const sort = normalizeTaskSort(filters.sortBy, filters.sortOrder)
  const orderBy = buildTaskOrderBy(sort.sortBy, sort.sortOrder)

  const { tasks, total } =
    sort.sortBy === 'relevance'
      ? await listTasksByRelevance(where, skip, limit)
      : await listTasksByColumn(where, orderBy, skip, limit)

  return { tasks, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } }
}

async function listTasksByColumn(
  where: Prisma.TaskWhereInput,
  orderBy: Prisma.TaskOrderByWithRelationInput[],
  skip: number,
  limit: number,
) {
  const [tasks, total] = await Promise.all([
    prisma.task.findMany({
      where,
      include: taskInclude,
      orderBy,
      skip,
      take: limit,
    }),
    prisma.task.count({ where }),
  ])

  return { tasks, total }
}
