import { assertRecordingCapacity, withRecordingAdmission } from './external-recording-capacity'
import { randomUUID } from 'node:crypto'
import {
  isBdEquivalent,
  type ExternalMeetingRecordingResponse,
  type ExternalRecordingState,
} from '@agencyos/types'
import { externalMeetingLinkSchema } from '@agencyos/validation'
import type { ExternalMeetingRecording } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { roleWhereClause } from './meetings.service'
import { externalRecordingEnabled, ExternalRecordingError } from './external-recording-client'

export type RecordingActor = { userId: string; role: string }

export function recordingResponse(
  recording: ExternalMeetingRecording | null,
): ExternalMeetingRecordingResponse {
  return {
    enabled: externalRecordingEnabled(),
    recording: recording
      ? {
          id: recording.id,
          state:
            recording.stopRequested &&
            !['completed', 'failed', 'importing', 'post_processing'].includes(recording.state)
              ? 'leaving'
              : (recording.state as ExternalRecordingState),
          error: recording.error,
          canRetryImport:
            recording.state === 'failed' &&
            recording.botId !== null &&
            recording.importAttempts > 0 &&
            ['ended', 'fatal_error'].includes(recording.providerState ?? ''),
          updatedAt: recording.updatedAt.toISOString(),
        }
      : null,
  }
}

async function authorize(meetingId: string, actor: RecordingActor, write: boolean) {
  if (write && actor.role !== 'OWNER' && !isBdEquivalent(actor.role)) {
    throw new ExternalRecordingError('FORBIDDEN', 'You cannot manage meeting recordings', 403)
  }
  const access = write
    ? actor.role === 'OWNER'
      ? {}
      : { createdById: actor.userId }
    : roleWhereClause(actor.userId, actor.role)
  const meeting = await prisma.meeting.findFirst({
    where: { id: meetingId, deletedAt: null, ...access },
  })
  if (!meeting) throw new ExternalRecordingError('NOT_FOUND', 'Meeting not found', 404)
  return meeting
}

export async function getExternalRecording(meetingId: string, actor: RecordingActor) {
  await authorize(meetingId, actor, false)
  return recordingResponse(
    await prisma.externalMeetingRecording.findUnique({ where: { meetingId } }),
  )
}

function requireEnabled() {
  if (!externalRecordingEnabled())
    throw new ExternalRecordingError(
      'RECORDER_DISABLED',
      'External meeting recording is not configured',
      503,
    )
}

export async function requestExternalRecording(meetingId: string, actor: RecordingActor) {
  const meeting = await authorize(meetingId, actor, true)
  requireEnabled()
  return withRecordingAdmission(async (tx) => {
    const existing = await tx.externalMeetingRecording.findUnique({ where: { meetingId } })
    if (
      existing &&
      (existing.state !== 'failed' || recordingResponse(existing).recording?.canRetryImport)
    )
      return recordingResponse(existing)
    if (meeting.recordingStorageKey)
      throw new ExternalRecordingError(
        'RECORDING_EXISTS',
        'This meeting already has a recording',
        409,
      )
    const parsed = externalMeetingLinkSchema.safeParse({
      platform: meeting.platform,
      meetingLink: meeting.meetingLink,
    })
    if (!parsed.success)
      throw new ExternalRecordingError(
        'INVALID_MEETING_LINK',
        'Add a valid Teams, Zoom, or Google Meet link for the selected platform',
        400,
      )
    await assertRecordingCapacity(tx)
    if (existing) {
      await tx.externalMeetingRecording.updateMany({
        where: {
          id: existing.id,
          state: 'failed',
          OR: [{ leaseUntil: null }, { leaseUntil: { lt: new Date() } }],
        },
        data: {
          id: randomUUID(),
          botId: null,
          state: 'requested',
          providerState: null,
          stopRequested: false,
          error: null,
          requestedById: actor.userId,
          meetingUrl: parsed.data.meetingLink,
          recordingStorageKey: null,
          importAttempts: 0,
          leaseToken: null,
          leaseUntil: null,
          createdAt: new Date(),
        },
      })
      return recordingResponse(
        await tx.externalMeetingRecording.findUnique({ where: { meetingId } }),
      )
    }
    const recording = await tx.externalMeetingRecording.create({
      data: {
        id: randomUUID(),
        meetingId,
        requestedById: actor.userId,
        meetingUrl: parsed.data.meetingLink,
      },
    })
    return recordingResponse(recording)
  })
}

export async function stopExternalRecording(meetingId: string, actor: RecordingActor) {
  await authorize(meetingId, actor, true)
  requireEnabled()
  await prisma.externalMeetingRecording.updateMany({
    where: { meetingId, state: { notIn: ['completed', 'failed', 'importing', 'post_processing'] } },
    data: { stopRequested: true },
  })
  return getExternalRecording(meetingId, actor)
}

export async function retryExternalRecording(meetingId: string, actor: RecordingActor) {
  await authorize(meetingId, actor, true)
  requireEnabled()
  const recording = await prisma.externalMeetingRecording.findUnique({ where: { meetingId } })
  if (!recording || !recordingResponse(recording).recording?.canRetryImport) {
    throw new ExternalRecordingError(
      'RETRY_UNAVAILABLE',
      'There is no completed recording to import again',
      409,
    )
  }
  await prisma.externalMeetingRecording.updateMany({
    where: {
      id: recording.id,
      state: 'failed',
      OR: [{ leaseUntil: null }, { leaseUntil: { lt: new Date() } }],
    },
    data: { state: 'post_processing', error: null, importAttempts: 0 },
  })
  return getExternalRecording(meetingId, actor)
}
