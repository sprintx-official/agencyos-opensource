import { prisma } from '../../shared/lib/prisma'
import { checkProjectAccess } from '../../shared/access/project-access'

export interface RepositoryActor {
  userId: string
  role: string
}

export async function canViewProjectRepositories(
  actor: RepositoryActor,
  projectId: string,
): Promise<boolean> {
  if (actor.role === 'CLIENT') return false
  if (actor.role === 'OWNER') {
    return Boolean(
      await prisma.project.findFirst({
        where: { id: projectId },
        select: { id: true },
      }),
    )
  }
  return checkProjectAccess(actor.userId, actor.role, projectId)
}

export async function canConfigureProjectRepositories(
  actor: RepositoryActor,
  projectId: string,
): Promise<boolean> {
  if (actor.role === 'OWNER') {
    return Boolean(
      await prisma.project.findFirst({
        where: { id: projectId },
        select: { id: true },
      }),
    )
  }
  if (actor.role !== 'BUILDER') return false
  return Boolean(
    await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId: actor.userId } },
      select: { id: true },
    }),
  )
}
