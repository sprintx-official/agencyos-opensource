import type { Prisma } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { logger } from '../../shared/lib/logger'
import { getIO } from '../../shared/socket/index'
import { signAllAvatars } from '../../shared/lib/avatar'
import { MESSAGE_INCLUDE } from '../../shared/socket/conversation-message-shared'
import { signMessageWithSeq, toSeqNumber } from '../../shared/socket/conversation-message-create'
import { bumpUpdatedSeq } from '../chat-sync/seq'
import { createMeeting } from '../meetings/meetings.service'
import { ensureHuddleStartedMessage } from './calls.huddle-state'
import { startRoomComposite, stopEgress as livekitStopEgress } from './calls.livekit-client'
import { CallsAuthError, CallsNotFoundError } from './calls.service'
import { assertHuddleConversationAccess } from './calls.access'
import { safeEmit } from './calls.socket-emit'
import {
  clearStaleRecordingClaim,
  ensureCurrentParticipant,
  isAuthorizedToRecord,
  isAuthorizedToStopRecording,
  isRecordingClaimId,
  isStaleRecordingClaimId,
  makeRecordingClaimId,
  syncHuddleMeetingAttendees,
  updateHuddleStartedMessage,
} from './calls.recording-shared'

interface StartRecordingInput {
  huddleId: string
  userId: string
  role: string
  allowAutoRecord?: boolean
}

interface StopRecordingInput {
  huddleId: string
  userId: string
  role: string
}

export async function startRecording({
  huddleId,
  userId,
  role,
  allowAutoRecord,
}: StartRecordingInput): Promise<{ meetingId: string }> {
  const huddle = await prisma.huddle.findUnique({
    where: { id: huddleId },
    include: {
      conversation: {
        select: { id: true, title: true, projectId: true, accountId: true, type: true },
      },
      meeting: { select: { id: true, scheduleId: true, recordingStorageKey: true } },
    },
  })
  if (!huddle) throw new CallsNotFoundError('Huddle not found')
  if (huddle.status !== 'ACTIVE') throw new CallsNotFoundError('Huddle is not active')
  const scheduledMeetingId = huddle.meeting?.scheduleId ? huddle.meeting.id : null
  const isAutoRecord = Boolean(allowAutoRecord && scheduledMeetingId)
  if (scheduledMeetingId && huddle.meeting?.recordingStorageKey) {
    throw new CallsAuthError('Recording already in progress or completed')
  }
  await assertHuddleConversationAccess(userId, role, huddle.conversationId)
  if (!isAutoRecord && !isAuthorizedToRecord(userId, role, huddle.startedById)) {
    throw new CallsAuthError('Only the huddle starter or an admin can start recording')
  }
  const requesterPresent = await ensureCurrentParticipant(huddle, userId)
  if (!requesterPresent) {
    throw new CallsAuthError('You must be in the huddle to start recording')
  }
  let existingMeetingId = huddle.meetingId
  let existingRecordingEgressId = huddle.recordingEgressId
  if (existingRecordingEgressId && isStaleRecordingClaimId(existingRecordingEgressId)) {
    const cleared = await clearStaleRecordingClaim({
      id: huddle.id,
      meetingId: existingMeetingId,
      recordingEgressId: existingRecordingEgressId,
      deleteMeeting: !scheduledMeetingId,
    })
    if (cleared) {
      if (!scheduledMeetingId) existingMeetingId = null
      existingRecordingEgressId = null
    }
  }
  if ((existingMeetingId && !scheduledMeetingId) || existingRecordingEgressId) {
    throw new CallsAuthError('Recording already in progress or completed')
  }

  const recordingClaimId = makeRecordingClaimId()
  const claimed = await prisma.huddle.updateMany({
    where: {
      id: huddleId,
      status: 'ACTIVE',
      meetingId: scheduledMeetingId ?? null,
      recordingEgressId: null,
    },
    data: { recordingEgressId: recordingClaimId },
  })
  if (claimed.count === 0) {
    throw new CallsAuthError('Recording already in progress or completed')
  }

  const title = `Huddle — ${huddle.conversation.title ?? huddle.conversationId}`
  const now = new Date()

  let meeting: Awaited<ReturnType<typeof createMeeting>> | null = null
  let egressId: string | null = null
  try {
    meeting = scheduledMeetingId
      ? await prisma.meeting.findUniqueOrThrow({ where: { id: scheduledMeetingId } })
      : await createMeeting(
          {
            title,
            startTime: now,
            endTime: now,
            platform: 'OTHER',
            meetingType: 'HUDDLE',
            projectId: huddle.conversation.projectId ?? undefined,
            accountId: huddle.conversation.accountId ?? undefined,
          },
          userId,
        )

    egressId = await startRoomComposite(huddle.livekitRoom, meeting.id)

    const attached = await prisma.huddle.updateMany({
      where: { id: huddleId, status: 'ACTIVE', recordingEgressId: recordingClaimId },
      data: { meetingId: meeting.id, recordingEgressId: egressId },
    })
    if (attached.count === 0) {
      throw new CallsAuthError('Recording start was cancelled or superseded')
    }
  } catch (err) {
    const cleanupTasks: Promise<unknown>[] = [
      prisma.huddle.updateMany({
        where: { id: huddleId, recordingEgressId: recordingClaimId },
        data: scheduledMeetingId
          ? { recordingEgressId: null }
          : { meetingId: null, recordingEgressId: null },
      }),
    ]
    if (meeting && !scheduledMeetingId) {
      cleanupTasks.push(
        prisma.meeting.update({
          where: { id: meeting.id },
          data: { deletedAt: new Date() },
        }),
      )
    }
    if (egressId) {
      cleanupTasks.push(livekitStopEgress(egressId))
    }
    const cleanupResults = await Promise.allSettled(cleanupTasks)
    cleanupResults.forEach((result, index) => {
      if (result.status === 'rejected') {
        logger.warn(
          { err: result.reason, huddleId, meetingId: meeting?.id, cleanupStep: index },
          'recording start cleanup failed',
        )
      }
    })
    throw err
  }
  if (!meeting || !egressId) {
    throw new Error('Recording start failed before meeting or egress was created')
  }
  await syncHuddleMeetingAttendees(huddleId, meeting.id)

  const recordingMetadata = {
    meetingId: meeting.id,
    startedAt: now.toISOString(),
    status: 'PROCESSING_LIVE',
  }

  const huddleMsg = await prisma.message.findFirst({
    where: {
      conversationId: huddle.conversationId,
      messageType: 'HUDDLE_STARTED',
      metadata: { path: ['huddleId'], equals: huddleId },
    },
    orderBy: { sentAt: 'desc' },
  })
  if (huddleMsg) {
    const existing = (huddleMsg.metadata ?? {}) as Record<string, unknown>
    const updated = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const row = await tx.message.update({
        where: { id: huddleMsg.id },
        data: {
          metadata: {
            ...existing,
            recording: recordingMetadata,
          },
        },
        include: MESSAGE_INCLUDE,
      })
      return {
        ...row,
        updatedSeq: await bumpUpdatedSeq(tx, huddle.conversationId, huddleMsg.id),
      }
    })
    try {
      const signed = await signMessageWithSeq(updated)
      safeEmit(
        huddle.conversationId,
        'chat:message:updated',
        signed,
        { huddleId },
        'chat:message:updated emit failed after start recording',
      )
    } catch (err) {
      logger.warn({ err, huddleId }, 'chat:message:updated emit failed after start recording')
    }
  } else {
    try {
      const created = await ensureHuddleStartedMessage({
        huddleId,
        conversationId: huddle.conversationId,
        startedById: huddle.startedById,
        platform: huddle.conversation.type === 'DIRECT' ? 'DIRECT' : 'INTERNAL',
        projectId: huddle.conversation.projectId,
        accountId: huddle.conversation.accountId,
        sentAt: huddle.startedAt,
        metadata: { recording: recordingMetadata },
      })
      if (created.created) {
        const signed = await signAllAvatars(created.message)
        getIO()
          .to(`conversation:${huddle.conversationId}`)
          .emit('chat:message', {
            ...signed,
            references: [],
            serverSeq: toSeqNumber(created.message.serverSeq),
            updatedSeq: toSeqNumber(created.message.updatedSeq),
          })
      }
    } catch (err) {
      logger.warn({ err, huddleId }, 'huddle_started message create failed after start recording')
    }
  }

  safeEmit(
    huddle.conversationId,
    'call:recording_started',
    {
      huddleId,
      meetingId: meeting.id,
      startedById: userId,
      meetingOwnerId: meeting.createdById,
      stoppable: true,
      startedAt: now.toISOString(),
    },
    { huddleId },
    'call:recording_started emit failed',
  )

  logger.info({ huddleId, meetingId: meeting.id, egressId }, 'recording started')
  return { meetingId: meeting.id }
}

export async function stopRecording({ huddleId, userId, role }: StopRecordingInput): Promise<void> {
  const huddle = await prisma.huddle.findUnique({
    where: { id: huddleId },
    include: {
      conversation: {
        select: { type: true, projectId: true, accountId: true },
      },
      meeting: { select: { createdById: true } },
    },
  })
  if (!huddle) throw new CallsNotFoundError('Huddle not found')
  await assertHuddleConversationAccess(userId, role, huddle.conversationId)
  if (!huddle.recordingEgressId) throw new CallsNotFoundError('No recording in progress')
  if (isRecordingClaimId(huddle.recordingEgressId)) {
    throw new CallsAuthError('Recording is still starting')
  }

  if (
    !isAuthorizedToStopRecording({
      userId,
      role,
      meetingOwnerId: huddle.meeting?.createdById,
    })
  ) {
    throw new CallsAuthError('Only HR or the meeting owner can stop recording')
  }

  await livekitStopEgress(huddle.recordingEgressId)

  if (huddle.meetingId) {
    try {
      await updateHuddleStartedMessage(
        huddle.conversationId,
        huddleId,
        {
          recording: { meetingId: huddle.meetingId, status: 'PROCESSING' },
        },
        {
          startedById: huddle.startedById,
          startedAt: huddle.startedAt,
          conversation: {
            type: huddle.conversation.type,
            projectId: huddle.conversation.projectId,
            accountId: huddle.conversation.accountId,
          },
        },
      )
    } catch (err) {
      logger.warn(
        { err, huddleId, meetingId: huddle.meetingId },
        'recording stop metadata update failed',
      )
    }
  }

  safeEmit(
    huddle.conversationId,
    'call:recording_stopped',
    { huddleId },
    { huddleId },
    'call:recording_stopped emit failed',
  )

  logger.info({ huddleId, egressId: huddle.recordingEgressId }, 'recording stopped')
}

export async function startAutoRecordingForHuddle(args: {
  huddleId: string
  userId: string
}): Promise<void> {
  const huddle = await prisma.huddle.findUnique({
    where: { id: args.huddleId },
    select: {
      status: true,
      recordingEgressId: true,
      meeting: { select: { scheduleId: true, recordingStorageKey: true } },
    },
  })
  if (
    !huddle?.meeting?.scheduleId ||
    huddle.status !== 'ACTIVE' ||
    huddle.meeting?.recordingStorageKey ||
    (huddle.recordingEgressId && !isStaleRecordingClaimId(huddle.recordingEgressId))
  ) {
    return
  }

  const user = await prisma.user.findUnique({
    where: { id: args.userId },
    select: { role: true },
  })
  if (!user) return

  await startRecording({
    huddleId: args.huddleId,
    userId: args.userId,
    role: user.role,
    allowAutoRecord: true,
  })
}
