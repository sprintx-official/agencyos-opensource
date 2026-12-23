import type { ChatMemberAccess } from '@agencyos/types'
import { prisma } from '../../shared/lib/prisma'
import { signAllAvatars } from '../../shared/lib/avatar'
import { listRoomUserIds } from '../../shared/lib/room-presence'

const SYSTEM_USER_EMAIL_SUFFIX = '@system.agencyos'

const MEMBER_USER_SELECT = {
  id: true,
  firstName: true,
  lastName: true,
  status: true,
  avatarUrl: true,
  role: true,
  email: true,
  designation: true,
} as const

interface MemberUser {
  id: string
  firstName: string
  lastName: string
  status: string
  avatarUrl: string | null
  role: string
  email: string
  designation: string | null
}

const ELIGIBLE_USER_WHERE = {
  status: 'ACTIVE' as const,
  role: { notIn: ['HR' as const, 'CLIENT' as const] },
  NOT: { email: { endsWith: SYSTEM_USER_EMAIL_SUFFIX } },
}

async function getMembers(projectId: string) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { createdById: true, accountId: true },
  })
  if (!project) return []

  const [members, owners, creator, assignments] = await Promise.all([
    prisma.projectMember.findMany({
      where: { projectId },
      include: { user: { select: MEMBER_USER_SELECT } },
    }),
    prisma.user.findMany({
      where: { ...ELIGIBLE_USER_WHERE, role: 'OWNER' },
      select: MEMBER_USER_SELECT,
    }),
    prisma.user.findFirst({
      where: { ...ELIGIBLE_USER_WHERE, id: project.createdById },
      select: MEMBER_USER_SELECT,
    }),
    prisma.accountAssignment.findMany({
      where: { accountId: project.accountId, user: ELIGIBLE_USER_WHERE },
      select: { user: { select: MEMBER_USER_SELECT } },
    }),
  ])

  const seen = new Set<string>(members.map((m: { userId: string }) => m.userId))
  const implicit: Array<{
    id: string
    userId: string
    role: null
    access: ChatMemberAccess
    user: MemberUser
  }> = []
  const add = (user: MemberUser | null | undefined, access: ChatMemberAccess) => {
    if (!user || seen.has(user.id)) return
    seen.add(user.id)
    implicit.push({ id: `${access}:${user.id}`, userId: user.id, role: null, access, user })
  }
  owners.forEach((u: MemberUser) => add(u, 'owner'))
  add(creator, 'creator')
  assignments.forEach((a: { user: MemberUser }) => add(a.user, 'account'))

  return signAllAvatars([
    ...members.map((m: { userId: string }) => ({ ...m, access: 'member' as ChatMemberAccess })),
    ...implicit,
  ])
}

export async function getMembersWithPresence(projectId: string) {
  const [members, online] = await Promise.all([
    getMembers(projectId),
    listRoomUserIds(`project:${projectId}`),
  ])
  return members.map((m: { userId: string }) => ({ ...m, isOnline: online.has(m.userId) }))
}
