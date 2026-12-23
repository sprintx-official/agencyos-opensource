import type { ConversationType } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { logger } from '../../shared/lib/logger'
import { signAvatarUrl } from '../../shared/lib/avatar'
import { getIO } from '../../shared/socket/index'
import { ringConversationMembers } from '../../shared/socket/call-broadcast'
import { countStandardParticipants, isCallsEnabled } from './calls.livekit-client'
import { emitHuddleStartedMessage, endHuddle, shouldRingHuddleConversation } from './calls.service'
import { markStaleRingingMissed } from './calls.incoming.service'
import { reconcileRecordingEgresses } from './calls.recording-finalize.service'

const STALE_AFTER_MS = 5 * 60 * 1000
const JOINED_STALE_AFTER_MS = 60 * 1000
const SIDE_EFFECT_REPAIR_AFTER_MS = 10 * 1000

interface HuddleStartRepairRow {
  id: string
  callKind: 'AUDIO' | 'VIDEO'
  conversationId: string
  startedById: string
  conversation: {
    id: string
    title: string | null
    projectId: string | null
    accountId: string | null
    type: ConversationType
    deletedAt: Date | null
    project: { name: string } | null
  }
  startedBy: {
    id: string
    firstName: string
    lastName: string
    avatarUrl: string | null
  }
}

interface HuddleStartedMessageRepairRow {
  id: string
  conversationId: string
  startedAt: Date
  startedById: string
  conversation: {
    type: ConversationType
    projectId: string | null
    accountId: string | null
  }
}

export async function repairMissingHuddleStartSideEffects(): Promise<{ repaired: number }> {
  if (!isCallsEnabled) return { repaired: 0 }

  const cutoff = new Date(Date.now() - SIDE_EFFECT_REPAIR_AFTER_MS)
  const huddles = (await prisma.huddle.findMany({
    where: {
      status: 'ACTIVE',
      startedAt: { lt: cutoff },
      startSideEffectsAttemptedAt: null,
      recipients: { none: {} },
      conversation: { deletedAt: null },
    },
    take: 50,
    select: {
      id: true,
      callKind: true,
      conversationId: true,
      startedById: true,
      conversation: {
        select: {
          id: true,
          title: true,
          projectId: true,
          accountId: true,
          type: true,
          deletedAt: true,
          project: { select: { name: true } },
        },
      },
      startedBy: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          avatarUrl: true,
        },
      },
    },
  })) as HuddleStartRepairRow[]

  let repaired = 0

  for (const huddle of huddles) {
    try {
      const displayName =
        `${huddle.startedBy.firstName} ${huddle.startedBy.lastName}`.trim() || huddle.startedBy.id

      let targetCount = 0
      if (shouldRingHuddleConversation(huddle.conversation.type)) {
        targetCount = await ringConversationMembers(
          getIO(),
          {
            id: huddle.conversation.id,
            type: huddle.conversation.type,
            projectId: huddle.conversation.projectId,
            accountId: huddle.conversation.accountId,
            deletedAt: huddle.conversation.deletedAt,
          },
          {
            title: huddle.conversation.title,
            projectName: huddle.conversation.project?.name ?? null,
          },
          {
            huddleId: huddle.id,
            conversationId: huddle.conversationId,
            callKind: huddle.callKind === 'VIDEO' ? 'video' : 'audio',
            projectId: huddle.conversation.projectId,
            startedBy: {
              id: huddle.startedBy.id,
              name: displayName,
              avatarUrl: await signAvatarUrl(huddle.startedBy.avatarUrl),
            },
          },
          huddle.startedById,
        )
      }
      await prisma.huddle.update({
        where: { id: huddle.id },
        data: { startSideEffectsAttemptedAt: new Date() },
      })
      if (targetCount > 0) repaired += 1
    } catch (err) {
      logger.warn(
        { err, huddleId: huddle.id },
        'sweeper: failed to repair huddle start side effects',
      )
    }
  }

  if (repaired > 0) logger.info({ repaired }, 'sweeper: repaired huddle start side effects')
  return { repaired }
}

export async function repairMissingHuddleStartedMessages(): Promise<{ created: number }> {
  if (!isCallsEnabled) return { created: 0 }

  const cutoff = new Date(Date.now() - SIDE_EFFECT_REPAIR_AFTER_MS)
  const huddles = (await prisma.huddle.findMany({
    where: {
      status: 'ACTIVE',
      startedAt: { lt: cutoff },
      conversation: { deletedAt: null },
    },
    take: 50,
    select: {
      id: true,
      conversationId: true,
      startedAt: true,
      startedById: true,
      conversation: {
        select: {
          type: true,
          projectId: true,
          accountId: true,
        },
      },
    },
  })) as HuddleStartedMessageRepairRow[]

  let created = 0

  for (const huddle of huddles) {
    try {
      const didCreate = await emitHuddleStartedMessage({
        huddle: {
          id: huddle.id,
          conversationId: huddle.conversationId,
          startedAt: huddle.startedAt,
        },
        conversation: huddle.conversation,
        startedById: huddle.startedById,
      })
      if (didCreate) created += 1
    } catch (err) {
      logger.warn({ err, huddleId: huddle.id }, 'sweeper: failed to repair huddle started message')
    }
  }

  if (created > 0) logger.info({ created }, 'sweeper: repaired huddle started messages')
  return { created }
}

export async function endScheduledHuddlesPastEndTime(now = new Date()): Promise<{ ended: number }> {
  if (!isCallsEnabled) return { ended: 0 }

  const huddles = await prisma.huddle.findMany({
    where: {
      status: 'ACTIVE',
      meeting: { scheduleId: { not: null }, endTime: { lte: now }, deletedAt: null },
    },
    take: 50,
    select: { id: true },
  })
  if (huddles.length === 0) return { ended: 0 }

  let ended = 0
  for (const huddle of huddles) {
    try {
      await endHuddle(huddle.id)
      ended += 1
    } catch (err) {
      logger.error(
        { err, huddleId: huddle.id },
        'sweeper: failed to end scheduled huddle past its end time',
      )
    }
  }

  if (ended > 0) logger.info({ ended }, 'sweeper: ended scheduled huddles past their end time')
  return { ended }
}

export async function reconcileStaleHuddles(): Promise<{ ended: number }> {
  if (!isCallsEnabled) return { ended: 0 }

  await markStaleRingingMissed().catch((err) =>
    logger.error({ err }, 'sweeper: failed to mark stale ringing recipients missed'),
  )
  await repairMissingHuddleStartSideEffects().catch((err) =>
    logger.error({ err }, 'sweeper: failed to repair huddle start side effects'),
  )
  await repairMissingHuddleStartedMessages().catch((err) =>
    logger.error({ err }, 'sweeper: failed to repair huddle started messages'),
  )
  await reconcileRecordingEgresses().catch((err) =>
    logger.error({ err }, 'sweeper: failed to reconcile recording egresses'),
  )

  const candidates = await prisma.huddle.findMany({
    where: {
      status: 'ACTIVE',
      OR: [
        { startedAt: { lt: new Date(Date.now() - STALE_AFTER_MS) } },
        // Once someone has joined, an emptied huddle is abandoned — don't wait the full stale window.
        { startedAt: { lt: new Date(Date.now() - JOINED_STALE_AFTER_MS) }, sessions: { some: {} } },
      ],
    },
    take: 50,
    select: { id: true, livekitRoom: true },
  })

  if (candidates.length === 0) return { ended: 0 }

  let ended = 0

  for (const huddle of candidates) {
    try {
      const standard = await countStandardParticipants(huddle.livekitRoom)
      if (standard === null || standard > 0) continue
      await endHuddle(huddle.id)
      ended += 1
    } catch (err) {
      logger.error({ err, huddleId: huddle.id }, 'sweeper: failed to reconcile huddle')
    }
  }

  if (ended > 0) logger.info({ ended }, 'sweeper: ended stale huddles')
  return { ended }
}
