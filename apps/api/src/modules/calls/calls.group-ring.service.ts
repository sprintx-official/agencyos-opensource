import { prisma } from '../../shared/lib/prisma'
import { getIO } from '../../shared/socket/index'
import { getConversationTeamMemberIds } from '../../shared/socket/conversation-broadcast'
import { ringUserIds } from '../../shared/socket/call-broadcast'
import { signAvatarUrl } from '../../shared/lib/avatar'
import type { ConversationLite } from '../../shared/lib/conversation-access'

type GroupHuddle = {
  id: string
  conversationId: string
  callKind: 'AUDIO' | 'VIDEO'
  meetingId: string | null
  conversation: ConversationLite & { title: string | null; project: { name: string } | null }
  startedBy: { id: string; firstName: string; lastName: string; avatarUrl: string | null }
}

async function findGroupHuddle(huddleId: string): Promise<GroupHuddle | null> {
  return prisma.huddle.findFirst({
    where: { id: huddleId, status: 'ACTIVE' },
    select: {
      id: true,
      conversationId: true,
      callKind: true,
      meetingId: true,
      conversation: {
        select: {
          id: true,
          type: true,
          projectId: true,
          accountId: true,
          deletedAt: true,
          title: true,
          project: { select: { name: true } },
        },
      },
      startedBy: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } },
    },
  }) as Promise<GroupHuddle | null>
}

async function eligibleMemberIds(huddle: GroupHuddle): Promise<string[]> {
  if (huddle.conversation.type !== 'CHANNEL' && huddle.conversation.type !== 'PROJECT_CHAT')
    return []
  const [members, sessions, recipients] = await Promise.all([
    getConversationTeamMemberIds(huddle.conversation),
    prisma.huddleSession.findMany({
      where: { huddleId: huddle.id, leftAt: null },
      select: { userId: true },
    }),
    prisma.huddleRecipient.findMany({ where: { huddleId: huddle.id }, select: { userId: true } }),
  ])
  const unavailable = new Set([
    huddle.startedBy.id,
    ...sessions.map((row: { userId: string }) => row.userId),
    ...recipients.map((row: { userId: string }) => row.userId),
  ])
  return members.filter((id) => !unavailable.has(id))
}

export async function listGroupHuddleMembers(huddleId: string) {
  const huddle = await findGroupHuddle(huddleId)
  if (!huddle) return null
  const ids = await eligibleMemberIds(huddle)
  const users = await prisma.user.findMany({
    where: { id: { in: ids } },
    select: { id: true, firstName: true, lastName: true, avatarUrl: true },
  })
  return Promise.all(
    users.map(
      async (user: {
        id: string
        firstName: string
        lastName: string
        avatarUrl: string | null
      }) => ({
        userId: user.id,
        name: `${user.firstName} ${user.lastName}`.trim() || user.id,
        avatarUrl: await signAvatarUrl(user.avatarUrl),
      }),
    ),
  )
}

export async function ringGroupHuddleMember(huddleId: string, userId: string): Promise<boolean> {
  const huddle = await findGroupHuddle(huddleId)
  if (!huddle || !(await eligibleMemberIds(huddle)).includes(userId)) return false
  const name =
    `${huddle.startedBy.firstName} ${huddle.startedBy.lastName}`.trim() || huddle.startedBy.id
  await ringUserIds(getIO(), [userId], {
    huddleId: huddle.id,
    conversationId: huddle.conversationId,
    callKind: huddle.callKind === 'VIDEO' ? 'video' : 'audio',
    conversationName:
      huddle.conversation.type === 'PROJECT_CHAT'
        ? (huddle.conversation.project?.name ?? 'a project')
        : (huddle.conversation.title ?? 'a channel'),
    projectId: huddle.conversation.projectId,
    meetingId: huddle.meetingId,
    startedBy: {
      id: huddle.startedBy.id,
      name,
      avatarUrl: await signAvatarUrl(huddle.startedBy.avatarUrl),
    },
  })
  return true
}
