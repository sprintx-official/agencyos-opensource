import { prisma } from '../lib/prisma'

export async function checkProjectAccess(
  userId: string,
  role: string,
  projectId: string,
): Promise<boolean> {
  if (role === 'OWNER' || role === 'BD_MANAGER') return true
  const member = await prisma.projectMember.findUnique({
    where: { projectId_userId: { projectId, userId } },
  })
  if (member) return true
  if (role === 'HR') return false

  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { createdById: true, accountId: true },
  })
  if (!project) return false
  if (project.createdById === userId) return true

  const clientAssignment = await prisma.accountAssignment.findUnique({
    where: { accountId_userId: { accountId: project.accountId, userId } },
  })
  return !!clientAssignment
}
