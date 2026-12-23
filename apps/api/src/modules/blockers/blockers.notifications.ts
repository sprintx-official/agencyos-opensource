import type { Server } from 'socket.io'
import { dispatch } from '../notifications/notification-dispatcher'
import { getIO } from '../../shared/socket'
import { logger } from '../../shared/lib/logger'

const truncate = (s: string | null, n = 200) =>
  !s ? '' : s.length > n ? s.slice(0, n - 1) + '…' : s

export async function notifyBlockerAssignee(
  actorId: string,
  assigneeId: string,
  blockerId: string,
  description: string | null,
  projectId: string | null,
): Promise<void> {
  if (assigneeId === actorId) return
  try {
    await dispatch(getIO(), {
      recipientIds: [assigneeId],
      type: 'BLOCKER_ASSIGNED',
      persist: true,
      payload: {
        title: 'You were assigned a blocker',
        body: truncate(description),
        tag: `blocker:${blockerId}`,
        projectId,
        blockerId,
      },
    })
  } catch (err) {
    logger.error({ err, blockerId, assigneeId }, 'BLOCKER_ASSIGNED dispatch failed')
  }
}

export async function notifyBlockerMentioned(
  io: Server,
  recipientIds: string[],
  blockerId: string,
  description: string | null,
  projectId: string | null,
  conversationId: string | undefined,
  messageId: string | undefined,
): Promise<void> {
  if (recipientIds.length === 0) return
  try {
    await dispatch(io, {
      recipientIds,
      type: 'BLOCKER_MENTIONED',
      persist: true,
      dedup: { entityType: 'BLOCKER', entityId: blockerId },
      payload: {
        title: 'Your blocker was mentioned',
        body: truncate(description),
        tag: `blocker-mention:${messageId ?? blockerId}`,
        projectId,
        blockerId,
        conversationId,
        messageId,
      },
    })
  } catch (err) {
    logger.error({ err, blockerId, recipientIds }, 'BLOCKER_MENTIONED dispatch failed')
  }
}
