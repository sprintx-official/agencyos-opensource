import { Request, Response } from 'express'
import { logger } from '../../shared/lib/logger'
import { prisma } from '../../shared/lib/prisma'
import { getWebhookReceiver } from './calls.livekit-client'
import { openHuddleSession, closeHuddleSession, endHuddle } from './calls.service'
import { finalizeRecording } from './calls.recording-finalize.service'
import { startAutoRecordingForHuddle } from './calls.recording.service'
import { safeEmit } from './calls.socket-emit'

type RawBodyRequest = Request & { rawBody?: Buffer }

export async function handleLivekitWebhook(req: Request, res: Response): Promise<void> {
  const authHeader = req.header('authorization')
  if (!authHeader) {
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Missing signature' } })
    return
  }

  const rawBody = (req as RawBodyRequest).rawBody
  const body = Buffer.isBuffer(rawBody)
    ? rawBody.toString('utf8')
    : Buffer.isBuffer(req.body)
      ? req.body.toString('utf8')
      : ''

  let event: Awaited<ReturnType<ReturnType<typeof getWebhookReceiver>['receive']>>
  try {
    event = await getWebhookReceiver().receive(body, authHeader)
  } catch (err) {
    logger.warn({ err }, 'livekit webhook signature verification failed')
    res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Bad signature' } })
    return
  }

  logger.debug({ event: event.event, room: event.room?.name }, 'livekit webhook received')

  try {
    switch (event.event) {
      case 'participant_joined':
        await onParticipantJoined(event)
        break
      case 'participant_left':
        await onParticipantLeft(event)
        break
      case 'room_finished':
        await onRoomFinished(event)
        break
      case 'egress_ended':
        if (event.egressInfo) await finalizeRecording(event.egressInfo)
        break
      case 'egress_updated':
        logger.debug(
          { egressId: event.egressInfo?.egressId, status: event.egressInfo?.status },
          'egress_updated',
        )
        break
      default:
        logger.debug({ event: event.event }, 'livekit webhook: ignored event')
    }
  } catch (err) {
    logger.error({ err, event: event.event }, 'livekit webhook processing failed')
    res.status(500).json({
      error: { code: 'WEBHOOK_PROCESSING_FAILED', message: 'Webhook processing failed' },
    })
    return
  }

  res.json({ ok: true })
}

async function onParticipantJoined(event: {
  room?: { name?: string }
  participant?: { identity?: string }
}): Promise<void> {
  const roomName = event.room?.name
  const userId = event.participant?.identity
  if (!roomName || !userId) return

  const huddle = await prisma.huddle.findUnique({ where: { livekitRoom: roomName } })
  if (!huddle) {
    logger.warn({ roomName }, 'livekit webhook: huddle not found for participant_joined')
    return
  }
  if (huddle.status !== 'ACTIVE') {
    logger.debug({ huddleId: huddle.id, status: huddle.status }, 'ignored stale participant_joined')
    return
  }

  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true } })
  if (!user) {
    logger.warn({ huddleId: huddle.id, userId }, 'livekit webhook: unknown participant identity')
    return
  }

  const opened = await openHuddleSession({ huddleId: huddle.id, userId })
  if (!opened) return

  await startAutoRecordingForHuddle({ huddleId: huddle.id, userId }).catch((err) => {
    logger.warn({ err, huddleId: huddle.id, userId }, 'huddle auto-record failed')
  })

  safeEmit(
    huddle.conversationId,
    'call:participant_joined',
    { huddleId: huddle.id, userId },
    { huddleId: huddle.id },
    'failed to emit call:participant_joined',
  )
}

async function onParticipantLeft(event: {
  room?: { name?: string }
  participant?: { identity?: string }
}): Promise<void> {
  const roomName = event.room?.name
  const userId = event.participant?.identity
  if (!roomName || !userId) return

  const huddle = await prisma.huddle.findUnique({ where: { livekitRoom: roomName } })
  if (!huddle) return

  const closed = await closeHuddleSession({ huddleId: huddle.id, userId })
  if (!closed) return

  safeEmit(
    huddle.conversationId,
    'call:participant_left',
    { huddleId: huddle.id, userId },
    { huddleId: huddle.id },
    'failed to emit call:participant_left',
  )

  if (huddle.status !== 'ACTIVE') return

  const remainingOpen = await prisma.huddleSession.count({
    where: { huddleId: huddle.id, leftAt: null },
  })
  if (remainingOpen === 0) await endHuddle(huddle.id)
}

async function onRoomFinished(event: { room?: { name?: string } }): Promise<void> {
  const roomName = event.room?.name
  if (!roomName) return

  const huddle = await prisma.huddle.findUnique({ where: { livekitRoom: roomName } })
  if (!huddle || huddle.status === 'ENDED') return

  await endHuddle(huddle.id)
}
