import { mayUse } from '../access/access-state'
import type { Server } from 'socket.io'
import { BD_ROLES } from '@agencyos/types'
import { prisma } from '../lib/prisma'
import { logger } from '../lib/logger'
import type { ConversationLite } from '../lib/conversation-access'

async function getConversationMemberIds(conversation: ConversationLite): Promise<string[]> {
  if (conversation.type === 'PROJECT_CHAT' && conversation.projectId) {
    const members = await prisma.projectMember.findMany({
      where: { projectId: conversation.projectId },
      select: { userId: true },
    })
    return members.map((m: { userId: string }) => m.userId)
  }
  const members = await prisma.conversationMember.findMany({
    where: { conversationId: conversation.id },
    select: { userId: true },
  })
  return members.map((m: { userId: string }) => m.userId)
}

export async function getConversationTeamMemberIds(
  conversation: ConversationLite,
): Promise<string[]> {
  const memberIds = await getConversationMemberIds(conversation)
  if (memberIds.length === 0) return []

  const teamUsers = await prisma.user.findMany({
    where: { id: { in: memberIds }, role: { not: 'CLIENT' } },
    select: { id: true },
  })
  const teamIds = new Set(teamUsers.map((u: { id: string }) => u.id))
  return memberIds.filter((id) => teamIds.has(id))
}

export async function getConversationViewerIds(conversation: ConversationLite): Promise<string[]> {
  const memberIds = await getConversationMemberIds(conversation)
  if (conversation.type === 'DIRECT' || conversation.type === 'CHANNEL') return memberIds

  const owners = await prisma.user.findMany({
    where: { role: { in: ['OWNER', 'BD_MANAGER'] }, status: 'ACTIVE', deletedAt: null },
    select: { id: true },
  })
  const viewerIds = new Set(memberIds)
  for (const owner of owners) viewerIds.add(owner.id)

  if (
    conversation.accountId &&
    (conversation.type === 'PROJECT_CHAT' || conversation.type === 'IMPORTED')
  ) {
    const accountBds = await prisma.user.findMany({
      where: {
        role: { in: [...BD_ROLES] },
        status: 'ACTIVE',
        deletedAt: null,
        OR: [
          { createdAccounts: { some: { id: conversation.accountId } } },
          { accountAssignments: { some: { accountId: conversation.accountId } } },
        ],
      },
      select: { id: true },
    })
    for (const bd of accountBds) viewerIds.add(bd.id)
  }

  return [...viewerIds]
}

export function broadcastConversationUpdated(
  io: Server,
  conversation: ConversationLite,
  lastMessageAt: Date,
): void {
  void (async () => {
    try {
      const viewerIds = await getConversationViewerIds(conversation)
      const payload = {
        conversationId: conversation.id,
        lastMessageAt: lastMessageAt.toISOString(),
      }
      for (const userId of viewerIds) {
        if (!mayUse(userId, ['conversations'])) continue
        io.to(`user:${userId}`).emit('conversation:updated', payload)
      }
    } catch (err) {
      logger.error({ err, conversationId: conversation.id }, 'broadcastConversationUpdated failed')
    }
  })()
}
