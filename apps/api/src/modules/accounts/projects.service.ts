import { prisma } from '../../shared/lib/prisma'
import { USER_PUBLIC_SELECT } from '../../shared/lib/prisma-selects'

export async function listAccountProjects(accountId: string) {
  return prisma.project.findMany({
    where: { accountId, deletedAt: null },
    select: {
      id: true,
      name: true,
      status: true,
      createdAt: true,
      members: {
        select: {
          user: { select: USER_PUBLIC_SELECT },
          role: true,
        },
      },
      deliverables: {
        where: { deletedAt: null },
        select: {
          id: true,
          name: true,
          status: true,
          startDate: true,
          endDate: true,
          order: true,
          assignedTo: { select: USER_PUBLIC_SELECT },
        },
        orderBy: { order: 'asc' },
      },
      _count: { select: { deliverables: { where: { deletedAt: null } } } },
    },
    orderBy: { createdAt: 'desc' },
  })
}
