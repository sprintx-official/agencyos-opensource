import { prisma } from '../../shared/lib/prisma'
import { logger } from '../../shared/lib/logger'
import {
  adminMuteParticipant,
  removeParticipant as livekitRemoveParticipant,
  deleteRoom as livekitDeleteRoom,
} from './calls.livekit-client'
import { endHuddle, closeHuddleSession, CallsAuthError, CallsNotFoundError } from './calls.service'
import { requireHuddleOrThrow, assertHuddleConversationAccess } from './calls.access'
import { markRecipientRemoved } from './calls.incoming.service'
import { safeEmit } from './calls.socket-emit'

export async function forceMuteParticipant(args: {
  huddleId: string
  callerUserId: string
  callerRole: string
  targetUserId: string
}): Promise<boolean> {
  if (args.callerRole !== 'OWNER') throw new CallsAuthError('Only admins can force-mute')
  if (args.callerUserId === args.targetUserId) {
    throw new CallsAuthError('Cannot moderate yourself')
  }

  const huddle = await requireHuddleOrThrow(args.huddleId)
  if (huddle.status !== 'ACTIVE') throw new CallsNotFoundError('Huddle is not active')

  await assertHuddleConversationAccess(args.callerUserId, args.callerRole, huddle.conversationId)

  const muted = await adminMuteParticipant(huddle.livekitRoom, args.targetUserId)
  if (!muted) return false

  safeEmit(
    huddle.conversationId,
    'call:force_muted',
    { huddleId: args.huddleId, userId: args.targetUserId },
    { huddleId: args.huddleId },
    'call:force_muted emit failed',
  )
  return true
}

export async function removeFromCall(args: {
  huddleId: string
  callerUserId: string
  callerRole: string
  targetUserId: string
}): Promise<void> {
  if (args.callerRole !== 'OWNER') throw new CallsAuthError('Only admins can remove participants')
  if (args.callerUserId === args.targetUserId) {
    throw new CallsAuthError('Cannot moderate yourself')
  }

  const huddle = await requireHuddleOrThrow(args.huddleId)
  if (huddle.status !== 'ACTIVE') throw new CallsNotFoundError('Huddle is not active')

  await assertHuddleConversationAccess(args.callerUserId, args.callerRole, huddle.conversationId)

  await markRecipientRemoved(args.huddleId, args.targetUserId)
  const closed = await closeHuddleSession({
    huddleId: args.huddleId,
    userId: args.targetUserId,
  })
  try {
    await livekitRemoveParticipant(huddle.livekitRoom, args.targetUserId)
  } catch (err) {
    logger.warn({ err, huddleId: args.huddleId }, 'removeFromCall: LiveKit removal failed')
  }

  safeEmit(
    huddle.conversationId,
    'call:participant_removed',
    { huddleId: args.huddleId, userId: args.targetUserId },
    { huddleId: args.huddleId },
    'call:participant_removed emit failed',
  )
  if (closed) {
    safeEmit(
      huddle.conversationId,
      'call:participant_left',
      { huddleId: args.huddleId, userId: args.targetUserId },
      { huddleId: args.huddleId },
      'call:participant_removed emit failed',
    )
  }

  if (closed && huddle.status === 'ACTIVE') {
    const remainingOpen = await prisma.huddleSession.count({
      where: { huddleId: args.huddleId, leftAt: null },
    })
    if (remainingOpen === 0) await endHuddle(args.huddleId)
  }
}

export async function endHuddleForEveryone(args: {
  huddleId: string
  callerUserId: string
  callerRole: string
}): Promise<void> {
  const huddle = await requireHuddleOrThrow(args.huddleId)

  await assertHuddleConversationAccess(args.callerUserId, args.callerRole, huddle.conversationId)

  const isStarter = huddle.startedById === args.callerUserId
  const isOwner = args.callerRole === 'OWNER'
  if (!isStarter && !isOwner) {
    throw new CallsAuthError('Only the host can end the huddle for everyone')
  }

  if (huddle.status === 'ACTIVE') {
    await endHuddle(args.huddleId)
  } else {
    safeEmit(
      huddle.conversationId,
      'call:ended',
      { huddleId: huddle.id },
      { huddleId: huddle.id },
      'endHuddleForEveryone: emit call:ended failed',
    )
  }

  try {
    await livekitDeleteRoom(huddle.livekitRoom)
  } catch (err) {
    logger.warn({ err, huddleId: huddle.id }, 'endHuddleForEveryone: deleteRoom failed')
  }
}
