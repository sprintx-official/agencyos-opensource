import type { Server } from 'socket.io'
import { prisma } from '../../shared/lib/prisma'
import { logger } from '../../shared/lib/logger'
import { notifyBlockerMentioned } from './blockers.notifications'

// Notifies a blocker's assignee and creator when it's referenced in a chat
// message. Caller is responsible for having verified the sender could see the
// blockers (e.g. via validateSenderCanReference).
export async function dispatchBlockerMentions(
  io: Server,
  senderId: string,
  blockerIds: string[],
  conversationId: string,
  messageId: string,
): Promise<void> {
  if (blockerIds.length === 0) return

  let blockers: Array<{
    id: string
    assignedToId: string
    assignedById: string
    projectId: string | null
    description: string | null
  }>

  try {
    blockers = await prisma.blocker.findMany({
      where: { id: { in: blockerIds }, deletedAt: null },
      select: {
        id: true,
        assignedToId: true,
        assignedById: true,
        projectId: true,
        description: true,
      },
    })
  } catch (err) {
    logger.error({ err, blockerIds, messageId }, 'blocker mention dispatch failed')
    return
  }

  for (const blocker of blockers) {
    try {
      const recipients = Array.from(new Set([blocker.assignedToId, blocker.assignedById])).filter(
        (id) => id !== senderId,
      )
      if (recipients.length === 0) continue
      await notifyBlockerMentioned(
        io,
        recipients,
        blocker.id,
        blocker.description,
        blocker.projectId,
        conversationId,
        messageId,
      )
    } catch (err) {
      logger.error({ err, blockerId: blocker.id, messageId }, 'blocker mention notification failed')
    }
  }
}
