import { randomUUID } from 'node:crypto'
import { EgressStatus } from '@livekit/protocol'
import { Prisma } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { logger } from '../../shared/lib/logger'
import { getIO } from '../../shared/socket/index'
import { signAllAvatars } from '../../shared/lib/avatar'
import { MESSAGE_INCLUDE } from '../../shared/socket/conversation-message-shared'
import { signMessageWithSeq, toSeqNumber } from '../../shared/socket/conversation-message-create'
import { nextSeq } from '../chat-sync/seq'
import { ensureHuddleStartedMessage } from './calls.huddle-state'
import { isParticipantInRoom } from './calls.livekit-client'
import { openHuddleSession } from './calls.service'

const RECORDING_PENDING_PREFIX = 'pending:'
const RECORDING_PENDING_TTL_MS = 5 * 60 * 1000

export function makeRecordingClaimId(): string {
  return `${RECORDING_PENDING_PREFIX}${Date.now()}:${randomUUID()}`
}

export function isRecordingClaimId(value: string): boolean {
  return value.startsWith(RECORDING_PENDING_PREFIX)
}

export function isStaleRecordingClaimId(value: string, now = Date.now()): boolean {
  if (!isRecordingClaimId(value)) return false
  const timestamp = Number(value.slice(RECORDING_PENDING_PREFIX.length).split(':', 1)[0])
  if (!Number.isFinite(timestamp)) return true
  return now - timestamp > RECORDING_PENDING_TTL_MS
}

export async function clearStaleRecordingClaim(huddle: {
  id: string
  meetingId: string | null
  recordingEgressId: string
  deleteMeeting?: boolean
}): Promise<boolean> {
  const shouldDeleteMeeting = huddle.deleteMeeting !== false
  const didClear = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const cleared = await tx.huddle.updateMany({
      where: { id: huddle.id, recordingEgressId: huddle.recordingEgressId },
      data: shouldDeleteMeeting
        ? { meetingId: null, recordingEgressId: null }
        : { recordingEgressId: null },
    })
    if (cleared.count === 0) return false

    if (huddle.meetingId && shouldDeleteMeeting) {
      await tx.meeting.update({
        where: { id: huddle.meetingId },
        data: { deletedAt: new Date() },
      })
    }
    return true
  })
  if (!didClear) return false

  logger.warn(
    { huddleId: huddle.id, egressId: huddle.recordingEgressId },
    'cleared stale recording start claim',
  )
  return true
}

const RECORDING_FINALIZE_RETRY_WINDOW_MS = 5 * 60 * 1000

function egressNanosToMs(value: unknown): number | null {
  const nanos = toFiniteNumber(value)
  if (nanos <= 0) return null
  return nanos / 1_000_000
}

export function isWithinRecordingFinalizeRetryWindow(
  egressInfo: { endedAt?: unknown; updatedAt?: unknown },
  now = Date.now(),
): boolean {
  const endedAtMs = egressNanosToMs(egressInfo.endedAt) ?? egressNanosToMs(egressInfo.updatedAt)
  if (endedAtMs === null) return false
  return now - endedAtMs < RECORDING_FINALIZE_RETRY_WINDOW_MS
}

const RECORDING_STUCK_GRACE_MS = 5 * 60 * 1000

export function isStuckRecordingEgress(
  huddle: { status: string; endedAt: Date | null },
  now = Date.now(),
): boolean {
  return (
    huddle.status === 'ENDED' &&
    huddle.endedAt !== null &&
    now - huddle.endedAt.getTime() > RECORDING_STUCK_GRACE_MS
  )
}

export function isRunningEgressStatus(status: EgressStatus): boolean {
  return status === EgressStatus.EGRESS_STARTING || status === EgressStatus.EGRESS_ACTIVE
}

export function isTerminalEgressStatus(status: EgressStatus): boolean {
  return (
    status === EgressStatus.EGRESS_COMPLETE ||
    status === EgressStatus.EGRESS_FAILED ||
    status === EgressStatus.EGRESS_ABORTED ||
    status === EgressStatus.EGRESS_LIMIT_REACHED
  )
}

function toFiniteNumber(value: unknown): number {
  try {
    const numeric = Number(value)
    return Number.isFinite(numeric) ? numeric : 0
  } catch {
    return 0
  }
}

export function toSafeNonNegativeInteger(value: unknown): number {
  const numeric = toFiniteNumber(value)
  if (numeric <= 0) return 0
  return Math.min(Number.MAX_SAFE_INTEGER, Math.round(numeric))
}

export function recordingDurationSecondsFromNanoseconds(value: unknown): number {
  const nanoseconds = toFiniteNumber(value)
  if (nanoseconds <= 0) return 0
  return Math.min(Number.MAX_SAFE_INTEGER, Math.round(nanoseconds / 1_000_000_000))
}

export function isAuthorizedToRecord(userId: string, role: string, startedById: string): boolean {
  return userId === startedById || role === 'OWNER'
}

export function isAuthorizedToStopRecording(input: {
  userId: string
  role: string
  meetingOwnerId: string | null | undefined
}): boolean {
  if (input.role === 'HR' || input.role === 'OWNER') return true
  return Boolean(input.meetingOwnerId && input.userId === input.meetingOwnerId)
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

async function isCurrentParticipant(huddleId: string, userId: string): Promise<boolean> {
  const open = await prisma.huddleSession.findFirst({
    where: { huddleId, userId, leftAt: null },
    select: { id: true },
  })
  return open !== null
}

export async function ensureCurrentParticipant(
  huddle: { id: string; livekitRoom: string },
  userId: string,
): Promise<boolean> {
  if (await isCurrentParticipant(huddle.id, userId)) return true

  const livekitPresent = await isParticipantInRoom(huddle.livekitRoom, userId)
  if (!livekitPresent) return false

  const opened = await openHuddleSession({ huddleId: huddle.id, userId })
  if (opened) return true

  return isCurrentParticipant(huddle.id, userId)
}

export async function syncHuddleMeetingAttendees(
  huddleId: string,
  meetingId: string,
): Promise<void> {
  const sessions = await prisma.huddleSession.findMany({
    where: { huddleId },
    select: { userId: true },
    distinct: ['userId'],
  })
  const userIds = Array.from(
    new Set(sessions.map((session: { userId: string }) => session.userId).filter(Boolean)),
  )
  if (userIds.length === 0) return

  await prisma.meetingAttendee.deleteMany({
    where: { meetingId, userId: { in: userIds } },
  })
  await prisma.meetingAttendee.createMany({
    data: userIds.map((userId) => ({ meetingId, userId, attended: true })),
  })
}

export async function findOrCreateRecordingAttachment(args: {
  storageKey: string
  fileName: string
  fileSize: number
  uploadedById: string
  projectId: string | null
  accountId: string | null
}): Promise<{
  id: string
  storageKey: string
  mimeType: string
  fileName: string
  fileSize: number
}> {
  const select = { id: true, storageKey: true, mimeType: true, fileName: true, fileSize: true }
  const existing = await prisma.attachment.findFirst({
    where: { storageKey: args.storageKey, deletedAt: null },
    select,
  })
  if (existing) return existing

  return prisma.attachment.create({
    data: {
      fileName: args.fileName,
      fileSize: args.fileSize,
      mimeType: 'video/mp4',
      storageKey: args.storageKey,
      uploadedById: args.uploadedById,
      projectId: args.projectId,
      accountId: args.accountId,
      fileType: 'VIDEO',
    },
    select,
  })
}

async function lockAndMergeMessageMetadata(
  conversationId: string,
  messageId: string,
  metaPatch: Record<string, unknown>,
) {
  return prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const seq = await nextSeq(tx, conversationId)
    await tx.$queryRaw`SELECT id FROM messages WHERE id = ${messageId} FOR UPDATE`
    const current = await tx.message.findUnique({
      where: { id: messageId },
      include: MESSAGE_INCLUDE,
    })
    if (!current) return null
    const existing = (current.metadata ?? {}) as Record<string, unknown>
    const merged: Record<string, unknown> = { ...existing, ...metaPatch }
    if (isPlainObject(existing.recording) && isPlainObject(metaPatch.recording)) {
      merged.recording = { ...existing.recording, ...metaPatch.recording }
    }
    return tx.message.update({
      where: { id: messageId },
      data: { metadata: merged as unknown as Prisma.InputJsonValue, updatedSeq: seq },
      include: MESSAGE_INCLUDE,
    })
  })
}

export async function updateHuddleStartedMessage(
  conversationId: string,
  huddleId: string,
  metaPatch: Record<string, unknown>,
  createIfMissing?: {
    startedById: string
    startedAt: Date
    conversation: { type: string; projectId: string | null; accountId: string | null }
  },
): Promise<void> {
  const msg = await prisma.message.findFirst({
    where: {
      conversationId,
      messageType: 'HUDDLE_STARTED',
      metadata: { path: ['huddleId'], equals: huddleId },
    },
    orderBy: { sentAt: 'desc' },
  })
  if (!msg) {
    if (!createIfMissing) return
    const created = await ensureHuddleStartedMessage({
      huddleId,
      conversationId,
      startedById: createIfMissing.startedById,
      platform: createIfMissing.conversation.type === 'DIRECT' ? 'DIRECT' : 'INTERNAL',
      projectId: createIfMissing.conversation.projectId,
      accountId: createIfMissing.conversation.accountId,
      sentAt: createIfMissing.startedAt,
      metadata: metaPatch,
    })
    if (!created.created) {
      const updated = await lockAndMergeMessageMetadata(
        conversationId,
        created.message.id,
        metaPatch,
      )
      if (!updated) return
      try {
        const signed = await signMessageWithSeq(updated)
        getIO().to(`conversation:${conversationId}`).emit('chat:message:updated', signed)
      } catch (err) {
        logger.warn(
          { err, huddleId },
          'chat:message:updated emit failed after recording message repair',
        )
      }
      return
    }
    try {
      const signed = await signAllAvatars(created.message)
      getIO()
        .to(`conversation:${conversationId}`)
        .emit('chat:message', {
          ...signed,
          references: [],
          serverSeq: toSeqNumber(created.message.serverSeq),
          updatedSeq: toSeqNumber(created.message.updatedSeq),
        })
    } catch (err) {
      logger.warn({ err, huddleId }, 'chat:message emit failed after recording message repair')
    }
    return
  }
  const updated = await lockAndMergeMessageMetadata(conversationId, msg.id, metaPatch)
  if (!updated) return
  try {
    const signed = await signMessageWithSeq(updated)
    getIO().to(`conversation:${conversationId}`).emit('chat:message:updated', signed)
  } catch (err) {
    logger.warn({ err, huddleId }, 'chat:message:updated emit failed in finalizeRecording')
  }
}
