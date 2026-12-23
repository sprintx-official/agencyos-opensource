import { randomUUID } from 'node:crypto'
import { prisma } from '../../shared/lib/prisma'
import { logger } from '../../shared/lib/logger'
import { getIO } from '../../shared/socket'
import { emitHuddleStartedMessage } from '../calls/calls.service'

type ScheduledHuddleRecord = {
  id: string
  conversationId: string
  startedAt: Date
  startedById: string
}

function isUniqueConstraintError(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: unknown }).code === 'P2002'
  )
}

function findActiveScheduledHuddle(meetingId: string) {
  return prisma.huddle.findFirst({
    where: { meetingId, status: 'ACTIVE' },
    select: { id: true, conversationId: true, startedAt: true, startedById: true },
  })
}

function findEndedScheduledHuddle(meetingId: string) {
  return prisma.huddle.findFirst({
    where: { meetingId, status: 'ENDED' },
    select: { id: true },
  })
}

async function emitScheduledHuddleStartedSideEffects(args: {
  huddle: ScheduledHuddleRecord
  conversation: { type: string; projectId: string | null; accountId: string | null }
}): Promise<void> {
  await emitHuddleStartedMessage({
    huddle: {
      id: args.huddle.id,
      conversationId: args.huddle.conversationId,
      startedAt: args.huddle.startedAt,
    },
    conversation: args.conversation,
    startedById: args.huddle.startedById,
  })
  getIO().to(`conversation:${args.huddle.conversationId}`).emit('call:started', {
    huddle: args.huddle,
  })
  await prisma.huddle.update({
    where: { id: args.huddle.id },
    data: { startSideEffectsAttemptedAt: new Date() },
  })
}

export async function ensureScheduledHuddleCore(args: {
  meetingId: string
  huddleConversationId: string
  startedById: string
  conversation: { type: string; projectId: string | null; accountId: string | null }
  sideEffectFailureLogMessage: string
}): Promise<
  { status: 'ended' } | { status: 'ok'; huddle: ScheduledHuddleRecord; created: boolean }
> {
  let huddle = await findActiveScheduledHuddle(args.meetingId)
  let created = false
  if (!huddle) {
    if (await findEndedScheduledHuddle(args.meetingId)) {
      return { status: 'ended' }
    }

    const huddleId = randomUUID()
    try {
      huddle = await prisma.huddle.create({
        data: {
          id: huddleId,
          conversationId: args.huddleConversationId,
          startedById: args.startedById,
          livekitRoom: huddleId,
          meetingId: args.meetingId,
          autoRecord: true,
        },
        select: { id: true, conversationId: true, startedAt: true, startedById: true },
      })
      created = true
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        huddle = await findActiveScheduledHuddle(args.meetingId)
        if (!huddle && (await findEndedScheduledHuddle(args.meetingId))) {
          return { status: 'ended' }
        }
      }
      if (!huddle) throw err
    }
  }

  if (created) {
    await emitScheduledHuddleStartedSideEffects({
      huddle,
      conversation: args.conversation,
    }).catch((err) => logger.warn({ err, huddleId: huddle!.id }, args.sideEffectFailureLogMessage))
  }

  return { status: 'ok', huddle, created }
}
