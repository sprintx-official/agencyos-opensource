import type { Prisma } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { logger } from '../../shared/lib/logger'
import { signAllAvatars } from '../../shared/lib/avatar'
import { getIO } from '../../shared/socket/index'
import { cancelRing } from '../../shared/socket/call-broadcast'
import { getConversationTeamMemberIds } from '../../shared/socket/conversation-broadcast'
import { countStandardParticipants, deleteRoom } from './calls.livekit-client'
import { dispatch } from '../notifications/notification-dispatcher'
import { ensureHuddleStartedMessage, markHuddleStartedMessageEnded } from './calls.huddle-state'
import { toSeqNumber } from '../../shared/socket/conversation-message-create'
import { shouldRingHuddleConversation } from './calls.service'
import { isRecordingClaimId } from './calls.recording-shared'
import { safeEmit } from './calls.socket-emit'
import { notifyMissedCall } from './calls.missed-notify'

export async function endHuddle(
  huddleId: string,
  options?: { requireNoOpenSessions?: boolean },
): Promise<void> {
  const huddle = await prisma.huddle.findUnique({
    where: { id: huddleId },
    include: {
      conversation: {
        select: {
          id: true,
          title: true,
          projectId: true,
          accountId: true,
          type: true,
          deletedAt: true,
          members: { select: { userId: true } },
          project: { select: { members: { select: { userId: true } } } },
        },
      },
      startedBy: { select: { firstName: true, lastName: true } },
    },
  })

  if (!huddle || huddle.status === 'ENDED') return

  const endedAt = new Date()
  // A leave without a clean `leave` (closed tab, missed webhook) leaves an open session that would block ending.
  const noRealParticipants =
    options?.requireNoOpenSessions === true
      ? (await countStandardParticipants(huddle.livekitRoom)) === 0
      : false

  let missedUserIds: string[] = []
  const ended = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    await tx.$executeRawUnsafe(
      `SELECT pg_advisory_xact_lock(hashtextextended($1, 0))`,
      `huddle-lifecycle:${huddleId}`,
    )

    if (options?.requireNoOpenSessions && !noRealParticipants) {
      const remainingOpen = await tx.huddleSession.count({
        where: { huddleId, leftAt: null },
      })
      if (remainingOpen > 0) return false
    }

    const transition = await tx.huddle.updateMany({
      where: { id: huddleId, status: { not: 'ENDED' } },
      data: { status: 'ENDED', endedAt },
    })
    if (transition.count === 0) return false
    await tx.huddleSession.updateMany({
      where: { huddleId, leftAt: null },
      data: { leftAt: endedAt },
    })
    const missed = await tx.huddleRecipient.findMany({
      where: { huddleId, status: { in: ['CALLING', 'RINGING'] } },
      select: { userId: true },
    })
    await tx.huddleRecipient.updateMany({
      where: { huddleId, status: { in: ['CALLING', 'RINGING'] } },
      data: { status: 'MISSED' },
    })
    missedUserIds = missed.map((m: { userId: string }) => m.userId)
    if (huddle.meetingId) {
      await tx.meeting.updateMany({
        where: { id: huddle.meetingId },
        data: { actualEndTime: endedAt },
      })
      await tx.meeting.updateMany({
        where: { id: huddle.meetingId, scheduleId: { not: null } },
        data: { startTime: huddle.startedAt, endTime: endedAt },
      })
    }
    return true
  })
  if (!ended) return
  logger.info({ huddleId }, 'huddle ended')
  void notifyMissedCall(huddleId, missedUserIds)

  safeEmit(
    huddle.conversationId,
    'call:ended',
    { huddleId },
    { huddleId },
    'endHuddle: emit call:ended failed',
  )

  if (huddle.recordingEgressId && !isRecordingClaimId(huddle.recordingEgressId)) {
    // Egress only finalizes on room disconnect; never stop it out-of-band.
    await deleteRoom(huddle.livekitRoom).catch((err) => {
      logger.warn({ err, huddleId }, 'endHuddle: failed to close LiveKit room for recording')
    })
  }

  const sessions = await prisma.huddleSession.findMany({
    where: { huddleId },
    select: { userId: true },
    distinct: ['userId'],
  })
  const participantIds = new Set<string>(sessions.map((s: { userId: string }) => s.userId))

  try {
    const users = await prisma.user.findMany({
      where: { id: { in: Array.from(participantIds) } },
      select: { id: true, firstName: true, lastName: true, avatarUrl: true },
    })
    const participants = users.map(
      (u: { id: string; firstName: string; lastName: string; avatarUrl: string | null }) => ({
        id: u.id,
        name: `${u.firstName} ${u.lastName}`.trim() || u.id,
        avatarUrl: u.avatarUrl ?? null,
      }),
    )

    const endedMetadata = {
      endedAt: endedAt.toISOString(),
      startedAt: huddle.startedAt.toISOString(),
      durationSeconds: Math.max(
        0,
        Math.round((endedAt.getTime() - huddle.startedAt.getTime()) / 1000),
      ),
      participantCount: participantIds.size,
      participants,
    }

    try {
      const result = await ensureHuddleStartedMessage({
        huddleId,
        conversationId: huddle.conversationId,
        startedById: huddle.startedById,
        platform: huddle.conversation.type === 'DIRECT' ? 'DIRECT' : 'INTERNAL',
        projectId: huddle.conversation.projectId,
        accountId: huddle.conversation.accountId,
        sentAt: huddle.startedAt,
        metadata: endedMetadata,
      })

      if (result.created) {
        const message = await signAllAvatars(result.message)
        getIO()
          .to(`conversation:${huddle.conversationId}`)
          .emit('chat:message', {
            ...message,
            references: [],
            serverSeq: toSeqNumber(result.message.serverSeq),
            updatedSeq: toSeqNumber(result.message.updatedSeq),
          })
      }
    } catch (err) {
      logger.warn({ err, huddleId }, 'failed to ensure huddle_started message before huddle ended')
    }

    await markHuddleStartedMessageEnded(huddle.conversationId, huddleId, endedMetadata)
  } catch (err) {
    logger.warn({ err, huddleId }, 'failed to mark huddle_started message ended')
  }

  try {
    if (!shouldRingHuddleConversation(huddle.conversation.type)) return

    const convMemberIds = await getConversationTeamMemberIds({
      id: huddle.conversation.id,
      type: huddle.conversation.type,
      projectId: huddle.conversation.projectId,
      accountId: huddle.conversation.accountId,
      deletedAt: huddle.conversation.deletedAt,
    })
    cancelRing(getIO(), convMemberIds, huddleId)
    const rungMissed = await prisma.huddleRecipient.findMany({
      where: { huddleId, status: 'MISSED' },
      select: { userId: true },
    })
    const rungMissedIds = new Set<string>(rungMissed.map((r: { userId: string }) => r.userId))
    const missedIds = convMemberIds.filter(
      (id: string) => !participantIds.has(id) && !rungMissedIds.has(id),
    )
    if (missedIds.length === 0) return

    const starterName = `${huddle.startedBy.firstName} ${huddle.startedBy.lastName}`.trim()

    await dispatch(getIO(), {
      recipientIds: missedIds,
      type: 'MEETING_REMINDER',
      persist: true,
      payload: {
        title: 'Missed huddle',
        body: starterName ? `You missed a huddle with ${starterName}` : 'You missed a huddle',
        tag: `missed-huddle:${huddleId}`,
        projectId: huddle.conversation.projectId ?? null,
        conversationId: huddle.conversationId,
      },
    })
  } catch (err) {
    logger.warn({ err, huddleId }, 'missed-huddle notification failed')
  }
}
