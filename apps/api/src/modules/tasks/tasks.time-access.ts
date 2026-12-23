import { prisma } from '../../shared/lib/prisma'
import { AuthRequest } from '../../shared/middleware/auth'
import { isTeamLeadOfUser } from '../../shared/lib/team-access'
import { findAccessibleTask } from './tasks.service'

export function canTrackTaskTime(
  role: string,
  task: { projectId: string | null; deliverableId: string | null },
): boolean {
  if (role !== 'BUILDER') return true
  return !!task.projectId && !!task.deliverableId
}

function canManageAnyTaskTime(role: string): boolean {
  return role === 'OWNER' || role === 'HR'
}

export async function canManageUserTaskTime(
  actor: AuthRequest['user'],
  userId: string,
): Promise<boolean> {
  if (!actor) return false
  if (canManageAnyTaskTime(actor.role)) return true
  if (actor.userId === userId) {
    const ledTeam = await prisma.team.findFirst({
      where: { teamLeadId: actor.userId, deletedAt: null },
      select: { id: true },
    })
    return ledTeam !== null
  }
  return isTeamLeadOfUser(actor.userId, userId)
}

export async function canAccessTask(actor: AuthRequest['user'], taskId: string): Promise<boolean> {
  if (!actor) return false
  if (canManageAnyTaskTime(actor.role)) return true
  const task = await findAccessibleTask({ userId: actor.userId, role: actor.role }, taskId)
  return task != null
}
