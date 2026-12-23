import { isBdEquivalent, type ProjectMemberInfo } from '@agencyos/types'

type MemberRoleRef = Pick<ProjectMemberInfo, 'userId' | 'role'>

export function isProjectLeadBuilder(
  members: MemberRoleRef[] | undefined,
  userId: string | null | undefined,
): boolean {
  if (!members || !userId) return false
  return members.some((member) => member.userId === userId && member.role === 'LEAD_BUILDER')
}

export function canManageProjectMembers(
  members: MemberRoleRef[] | undefined,
  userRole: string | null | undefined,
  userId: string | null | undefined,
): boolean {
  if (userRole === 'CLIENT') return false
  if (userRole === 'OWNER' || isBdEquivalent(userRole)) return true
  return isProjectLeadBuilder(members, userId)
}

export function canRemoveProjectMember(
  memberUserId: string,
  currentUserId: string | null | undefined,
): boolean {
  return !currentUserId || memberUserId !== currentUserId
}
