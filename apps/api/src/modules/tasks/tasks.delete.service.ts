import { prisma } from '../../shared/lib/prisma'
import { teamLedAssigneeWhere } from '../../shared/lib/team-access'
import { activeProjectTaskFilter, type ListTasksCtx } from './tasks.helpers'

export async function deleteTask(
  ctx: ListTasksCtx,
  id: string,
): Promise<{ reason: 'NOT_FOUND' | null }> {
  const { userId, role } = ctx
  const accessWhere =
    role === 'OWNER' ? {} : { OR: [{ assignedById: userId }, teamLedAssigneeWhere(userId)] }

  const existing = await prisma.task.findFirst({
    where: { id, deletedAt: null, ...activeProjectTaskFilter(), ...accessWhere },
  })

  if (!existing) return { reason: 'NOT_FOUND' }

  await prisma.$transaction(async (tx: typeof prisma) => {
    await tx.activeTaskTimer.deleteMany({ where: { taskId: id } })
    await tx.task.update({
      where: { id },
      data: { deletedAt: new Date() },
    })
    await tx.activityLog.create({
      data: {
        userId,
        action: 'DELETED',
        entityType: 'TASK',
        entityId: id,
        description: `Deleted task "${existing.title}"`,
        metadata: {},
      },
    })
  })

  return { reason: null }
}
