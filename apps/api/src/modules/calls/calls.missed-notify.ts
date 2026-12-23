import { prisma } from '../../shared/lib/prisma'
import { logger } from '../../shared/lib/logger'
import { getIO } from '../../shared/socket/index'
import { dispatch } from '../notifications/notification-dispatcher'

export async function notifyMissedCall(huddleId: string, userIds: string[]): Promise<void> {
  if (userIds.length === 0) return
  try {
    const h = await prisma.huddle.findUnique({
      where: { id: huddleId },
      select: {
        id: true,
        conversationId: true,
        callKind: true,
        startedBy: { select: { firstName: true, lastName: true } },
        conversation: { select: { projectId: true, type: true } },
      },
    })
    if (!h) return
    await dispatch(getIO(), {
      recipientIds: userIds,
      type: 'CALL_MISSED',
      persist: true,
      dedup: { entityType: 'CONVERSATION', entityId: huddleId },
      payload: {
        title: `${h.startedBy.firstName} ${h.startedBy.lastName}`.trim() || 'AgencyOS',
        body: h.callKind === 'VIDEO' ? 'Missed video call' : 'Missed voice call',
        tag: `call:${huddleId}`,
        projectId: h.conversation.projectId,
        conversationId: h.conversationId,
        conversationType: h.conversation.type,
        huddleId,
      },
    })
  } catch (err) {
    logger.warn({ err, huddleId }, 'missed call notify failed')
  }
}
