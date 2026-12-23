import { isBdEquivalent, type ProjectMemberRole } from '@agencyos/types'
import { prisma } from '../../shared/lib/prisma'
import { USER_SELECT, USER_PUBLIC_SELECT } from '../../shared/lib/prisma-selects'
import { findProjectForRole } from './projects.service'

export async function listMembers(projectId: string, publicOnly = false) {
  return prisma.projectMember.findMany({
    where: { projectId },
    include: {
      user: { select: publicOnly ? USER_PUBLIC_SELECT : USER_SELECT },
    },
  })
}

export async function addMember(
  projectId: string,
  memberData: Record<string, unknown>,
  assignedById: string,
) {
  return prisma.projectMember.create({
    data: { ...memberData, projectId, assignedById },
    include: {
      user: { select: USER_SELECT },
    },
  })
}

export async function updateMemberRole(memberId: string, role: ProjectMemberRole) {
  return prisma.projectMember.update({
    where: { id: memberId },
    data: { role },
    include: { user: { select: USER_SELECT } },
  })
}

export async function removeMember(memberId: string) {
  return prisma.projectMember.delete({ where: { id: memberId } })
}

export async function findProjectForMemberManagement(
  projectId: string,
  userId: string,
  role: string,
) {
  if (role === 'CLIENT') return null
  if (role === 'OWNER' || isBdEquivalent(role)) {
    return findProjectForRole(projectId, userId, role)
  }
  return prisma.project.findFirst({
    where: { id: projectId, members: { some: { userId, role: 'LEAD_BUILDER' } } },
  })
}

export async function findMember(memberId: string, projectId: string) {
  return prisma.projectMember.findFirst({
    where: { id: memberId, projectId },
    include: { user: { select: USER_PUBLIC_SELECT } },
  })
}

export async function isProjectMember(projectId: string, userId: string) {
  const member = await prisma.projectMember.findFirst({
    where: { projectId, userId },
    select: { id: true },
  })
  return !!member
}
