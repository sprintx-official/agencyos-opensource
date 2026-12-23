import { prisma } from '../../shared/lib/prisma'
import { projectRoleWhereClause } from './projects.service'

export async function listProjectOptions(params: {
  userId: string
  role: string
  clientProjectIds?: readonly string[]
}): Promise<Array<{ id: string; name: string; accountId: string }>> {
  const where = {
    deletedAt: null as null,
    ...(params.role === 'CLIENT'
      ? { id: { in: [...(params.clientProjectIds ?? [])] } }
      : projectRoleWhereClause(params.userId, params.role)),
  }
  return prisma.project.findMany({
    where,
    select: { id: true, name: true, accountId: true },
    orderBy: { name: 'asc' },
  })
}
