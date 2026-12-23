import type { EgressInfo } from '@livekit/protocol'
import type { Prisma } from '@prisma/client'
import { EgressStatus } from '@livekit/protocol'
import { prisma } from '../../shared/lib/prisma'
import { logger } from '../../shared/lib/logger'
import { getIO } from '../../shared/socket/index'
import { getConversationTeamMemberIds } from '../../shared/socket/conversation-broadcast'
import { getPresignedUrl } from '../../shared/lib/storage'
import { enqueueAttachmentExtraction } from '../file-intelligence/worker'
import { startMeetingTranscription } from './calls.recording-transcription'
import { getEgressInfo, stopEgress } from './calls.livekit-client'
import { dispatch } from '../notifications/notification-dispatcher'
import {
  clearStaleRecordingClaim,
  findOrCreateRecordingAttachment,
  isRecordingClaimId,
  isRunningEgressStatus,
  isStaleRecordingClaimId,
  isStuckRecordingEgress,
  isTerminalEgressStatus,
  isWithinRecordingFinalizeRetryWindow,
  recordingDurationSecondsFromNanoseconds,
  syncHuddleMeetingAttendees,
  toSafeNonNegativeInteger,
  updateHuddleStartedMessage,
} from './calls.recording-shared'

export async function finalizeRecording(egressInfo: EgressInfo): Promise<void> {
  const egressId = egressInfo.egressId
  if (!egressId) {
    logger.warn('finalizeRecording: missing egressId')
    return
  }

  let claimedHuddleId: string | null = null
  try {
    const huddle = await prisma.huddle.findFirst({
      where: { recordingEgressId: egressId },
      include: {
        meeting: { select: { scheduleId: true } },
        conversation: {
          select: {
            id: true,
            projectId: true,
            accountId: true,
            type: true,
            deletedAt: true,
            members: { select: { userId: true } },
            project: { select: { members: { select: { userId: true } } } },
          },
        },
      },
    })
    if (!huddle || !huddle.meetingId) {
      logger.warn({ egressId }, 'finalizeRecording: huddle/meeting not found for egress')
      return
    }

    const fileResult = egressInfo.fileResults?.[0]
    const isScheduledMeeting = Boolean(huddle.meeting?.scheduleId)
    const egressLog = {
      egressId,
      huddleId: huddle.id,
      status: egressInfo.status,
      error: egressInfo.error ?? null,
    }
    const endedWithError =
      egressInfo.status === EgressStatus.EGRESS_FAILED ||
      egressInfo.status === EgressStatus.EGRESS_ABORTED
    // A stop aborts the egress after it has written the MP4, so a non-clean status can still carry a usable file.
    // A 0-byte fileResult means the egress aborted before writing anything (e.g. "Start signal not received").
    const fileSize = toSafeNonNegativeInteger(fileResult?.size)
    const hasUsableFile = Boolean(fileResult) && fileSize > 0
    if (!hasUsableFile) {
      if (isWithinRecordingFinalizeRetryWindow(egressInfo)) {
        logger.warn(egressLog, 'recording egress has no usable file yet; keeping it for retry')
        return
      }

      const claimed = await prisma.huddle.updateMany({
        where: { id: huddle.id, recordingEgressId: egressId },
        data: { recordingEgressId: null },
      })
      if (claimed.count === 0) {
        logger.info(
          { egressId, huddleId: huddle.id },
          'finalizeRecording: egress already finalized',
        )
        return
      }
      claimedHuddleId = huddle.id

      if (!isScheduledMeeting) {
        await prisma.meeting.update({
          where: { id: huddle.meetingId },
          data: { deletedAt: new Date() },
        })
      }
      await updateHuddleStartedMessage(
        huddle.conversation.id,
        huddle.id,
        {
          recording: { meetingId: huddle.meetingId, status: 'FAILED' },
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
      try {
        getIO()
          .to(`conversation:${huddle.conversation.id}`)
          .emit('call:recording_failed', { huddleId: huddle.id })
      } catch (err) {
        logger.warn({ err, huddleId: huddle.id }, 'call:recording_failed emit failed')
      }
      if (!isScheduledMeeting) {
        await prisma.huddle.update({
          where: { id: huddle.id },
          data: { meetingId: null },
        })
      }
      logger.warn(egressLog, 'egress ended without a usable recording')
      return
    }

    if (endedWithError) {
      logger.warn(egressLog, 'egress ended uncleanly; finalizing the uploaded file')
    }

    const storageKey = `recordings/${huddle.meetingId}.mp4`
    const fileName = fileResult?.filename ?? `${huddle.meetingId}.mp4`
    const durationSeconds = recordingDurationSecondsFromNanoseconds(fileResult?.duration)

    const claimed = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const claimedHuddle = await tx.huddle.updateMany({
        where: { id: huddle.id, recordingEgressId: egressId },
        data: { recordingEgressId: null },
      })
      if (claimedHuddle.count === 0) return false

      const meeting = await tx.meeting.findFirst({
        where: { id: huddle.meetingId },
        select: { recordingStorageKey: true },
      })
      if (!meeting) return false
      if (meeting.recordingStorageKey) return meeting.recordingStorageKey === storageKey

      const updatedMeeting = await tx.meeting.updateMany({
        where: { id: huddle.meetingId, recordingStorageKey: null },
        data: {
          recordingStorageKey: storageKey,
          recordingMimeType: 'video/mp4',
          transcript: null,
          keyOutcomes: null,
          transcriptStatus: 'NONE',
          transcriptError: null,
          ...(isScheduledMeeting ? {} : { endTime: new Date() }),
        },
      })
      if (updatedMeeting.count > 0) return true

      const racedMeeting = await tx.meeting.findFirst({
        where: { id: huddle.meetingId },
        select: { recordingStorageKey: true },
      })
      return racedMeeting?.recordingStorageKey === storageKey
    })

    if (!claimed) {
      logger.info({ egressId, huddleId: huddle.id }, 'finalizeRecording: egress already finalized')
      return
    }
    claimedHuddleId = huddle.id

    await syncHuddleMeetingAttendees(huddle.id, huddle.meetingId)

    const attachment = await findOrCreateRecordingAttachment({
      storageKey,
      fileName,
      fileSize,
      uploadedById: huddle.startedById,
      projectId: huddle.conversation.projectId ?? null,
      accountId: huddle.conversation.accountId ?? null,
    })

    await enqueueAttachmentExtraction({
      attachmentId: attachment.id,
      storageKey: attachment.storageKey,
      mimeType: attachment.mimeType,
      fileName: attachment.fileName,
      fileSize: attachment.fileSize,
    })

    await startMeetingTranscription({ meetingId: huddle.meetingId, storageKey })

    await updateHuddleStartedMessage(
      huddle.conversation.id,
      huddle.id,
      {
        recording: { meetingId: huddle.meetingId, status: 'READY' },
        meetingCard: { meetingId: huddle.meetingId, durationSeconds },
        durationSeconds,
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

    try {
      getIO()
        .to(`conversation:${huddle.conversation.id}`)
        .emit('call:recording_ready', { huddleId: huddle.id, meetingId: huddle.meetingId })
    } catch (err) {
      logger.warn({ err, huddleId: huddle.id }, 'call:recording_ready emit failed')
    }

    try {
      const recipientIds = await getConversationTeamMemberIds({
        id: huddle.conversation.id,
        type: huddle.conversation.type,
        projectId: huddle.conversation.projectId,
        accountId: huddle.conversation.accountId,
        deletedAt: huddle.conversation.deletedAt,
      })
      if (recipientIds.length > 0) {
        await dispatch(getIO(), {
          recipientIds,
          type: 'MEETING_REMINDER',
          persist: true,
          dedup: { entityType: 'MEETING', entityId: `${huddle.meetingId}:recording-ready` },
          payload: {
            title: 'Recording ready',
            body: `Meeting recording is ready`,
            tag: `recording-ready:${huddle.meetingId}`,
            projectId: huddle.conversation.projectId ?? null,
            conversationId: huddle.conversation.id,
            meetingId: huddle.meetingId,
          },
        })
      }
    } catch (err) {
      logger.warn({ err, huddleId: huddle.id }, 'recording-ready notification failed')
    }

    logger.info(
      { huddleId: huddle.id, meetingId: huddle.meetingId, storageKey, durationSeconds },
      'recording finalized',
    )
  } catch (err) {
    if (claimedHuddleId) {
      await prisma.huddle
        .updateMany({
          where: { id: claimedHuddleId, recordingEgressId: null },
          data: { recordingEgressId: egressId },
        })
        .catch((restoreErr: unknown) => {
          logger.error(
            { err: restoreErr, egressId, huddleId: claimedHuddleId },
            'finalizeRecording: failed to restore egress claim for retry',
          )
        })
    }
    logger.error({ err, egressId }, 'finalizeRecording failed')
    throw err
  }
}

export async function reconcileRecordingEgresses(): Promise<{
  checked: number
  finalized: number
}> {
  const huddles = await prisma.huddle.findMany({
    where: { recordingEgressId: { not: null } },
    take: 25,
    select: {
      id: true,
      meetingId: true,
      recordingEgressId: true,
      status: true,
      endedAt: true,
      meeting: { select: { scheduleId: true } },
    },
  })

  let checked = 0
  let finalized = 0

  for (const huddle of huddles) {
    const egressId = huddle.recordingEgressId
    if (!egressId) continue
    if (isRecordingClaimId(egressId)) {
      if (isStaleRecordingClaimId(egressId)) {
        try {
          await clearStaleRecordingClaim({
            id: huddle.id,
            meetingId: huddle.meetingId,
            recordingEgressId: egressId,
            deleteMeeting: !huddle.meeting?.scheduleId,
          })
        } catch (err) {
          logger.error(
            { err, huddleId: huddle.id, egressId },
            'stale recording claim cleanup failed',
          )
        }
      }
      continue
    }
    checked += 1

    try {
      const info = await getEgressInfo(egressId)
      if (!info) continue
      if (!isTerminalEgressStatus(info.status)) {
        // StopEgress aborts an in-flight upload, so never stop an egress that is already finalizing.
        if (isStuckRecordingEgress(huddle) && isRunningEgressStatus(info.status)) {
          await stopEgress(egressId)
        }
        continue
      }
      await finalizeRecording(info)
      finalized += 1
    } catch (err) {
      logger.error({ err, huddleId: huddle.id, egressId }, 'recording egress reconciliation failed')
    }
  }

  if (finalized > 0) {
    logger.info({ checked, finalized }, 'recording egress reconciliation completed')
  }

  return { checked, finalized }
}

export async function getPlaybackUrl(huddleId: string): Promise<string | null> {
  const huddle = await prisma.huddle.findUnique({
    where: { id: huddleId },
    select: { meetingId: true },
  })
  if (!huddle?.meetingId) return null

  const meeting = await prisma.meeting.findFirst({
    where: { id: huddle.meetingId, deletedAt: null },
    select: { recordingStorageKey: true },
  })
  if (!meeting?.recordingStorageKey) return null

  return getPresignedUrl(meeting.recordingStorageKey, 'video/mp4', 900)
}
