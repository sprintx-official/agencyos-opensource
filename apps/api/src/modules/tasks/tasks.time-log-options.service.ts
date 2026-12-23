import { prisma } from '../../shared/lib/prisma'
import { isTeamLeadOfUser } from '../../shared/lib/team-access'
import { activeProjectTaskFilter, type ListTasksCtx } from './tasks.helpers'

export async function listTimeLogTaskOptions(ctx: ListTasksCtx, assignedToId: string) {
  const canView =
    ctx.role === 'OWNER' ||
    ctx.role === 'HR' ||
    ctx.userId === assignedToId ||
    (await isTeamLeadOfUser(ctx.userId, assignedToId))

  if (!canView) return null

  return prisma.task.findMany({
    where: {
      deletedAt: null,
      assignedToId,
      ...activeProjectTaskFilter(),
    },
    select: {
      id: true,
      title: true,
      status: true,
      project: { select: { id: true, name: true } },
      account: { select: { id: true, name: true } },
    },
    orderBy: [{ updatedAt: 'desc' }, { createdAt: 'desc' }],
    take: 50,
  })
}
