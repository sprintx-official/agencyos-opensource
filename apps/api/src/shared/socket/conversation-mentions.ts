import { isUserOnline } from '../../modules/presence/presence'
import type { Server } from 'socket.io'
import { prisma } from '../lib/prisma'
import type { ConversationLite } from '../lib/conversation-access'

export type MentionPayload = string[] | { userIds: string[]; everyone: boolean; here: boolean }

export interface NormalizedMentions {
  userIds: string[]
  everyone: boolean
  here: boolean
}

export function normalizeMentions(m: MentionPayload | undefined): NormalizedMentions {
  if (!m) return { userIds: [], everyone: false, here: false }
  if (Array.isArray(m)) return { userIds: m, everyone: false, here: false }
  return { userIds: m.userIds ?? [], everyone: !!m.everyone, here: !!m.here }
}

export async function resolveMentionRecipients(
  io: Server,
  conversation: ConversationLite,
  mentionsNorm: NormalizedMentions,
  senderId: string,
): Promise<string[]> {
  if (conversation.type === 'DIRECT') return []
  if (conversation.type === 'IMPORTED') return []

  const directIds = new Set<string>()

  for (const id of mentionsNorm.userIds) {
    if (id && id !== senderId) directIds.add(id)
  }

  if (mentionsNorm.everyone || mentionsNorm.here) {
    if (conversation.type === 'CHANNEL') {
      const members = await prisma.conversationMember.findMany({
        where: { conversationId: conversation.id, userId: { not: senderId } },
        select: { userId: true },
      })
      if (mentionsNorm.everyone) {
        for (const m of members) directIds.add(m.userId)
      } else if (mentionsNorm.here) {
        for (const m of members) {
          if (await isUserOnline(io, m.userId)) directIds.add(m.userId)
        }
      }
    } else if (conversation.type === 'PROJECT_CHAT' && conversation.projectId) {
      const members = await prisma.projectMember.findMany({
        where: { projectId: conversation.projectId },
        select: { userId: true },
      })
      if (mentionsNorm.everyone) {
        for (const m of members) {
          if (m.userId !== senderId) directIds.add(m.userId)
        }
      } else if (mentionsNorm.here) {
        for (const m of members) {
          if (m.userId !== senderId && (await isUserOnline(io, m.userId))) directIds.add(m.userId)
        }
      }
    }
  }

  return Array.from(directIds)
}
