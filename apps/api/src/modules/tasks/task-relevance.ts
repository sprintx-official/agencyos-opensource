import type { Prisma, TaskStatus } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { taskInclude } from './tasks.helpers'
import { buildKanbanTaskOrderBy } from './tasks.sort'

const GROUPS: TaskStatus[][] = [['IN_PROGRESS', 'IN_REVIEW'], ['TODO'], ['DONE']]

export async function listTasksByRelevance(
  where: Prisma.TaskWhereInput,
  skip: number,
  take: number,
) {
  const groupWheres = GROUPS.map((statuses) => ({ AND: [where, { status: { in: statuses } }] }))
  const counts = await Promise.all(
    groupWheres.map((groupWhere) => prisma.task.count({ where: groupWhere })),
  )
  let offset = 0
  const queries = groupWheres.map((groupWhere, index) => {
    const start = offset
    offset += counts[index]
    const groupSkip = Math.max(0, skip - start)
    const groupTake = Math.min(offset, skip + take) - Math.max(start, skip)
    if (groupTake <= 0) return Promise.resolve([])

    return prisma.task.findMany({
      where: groupWhere,
      include: taskInclude,
      orderBy: buildKanbanTaskOrderBy(GROUPS[index][0], 'relevance', 'asc'),
      skip: groupSkip,
      take: groupTake,
    })
  })

  return { tasks: (await Promise.all(queries)).flat(), total: offset }
}
