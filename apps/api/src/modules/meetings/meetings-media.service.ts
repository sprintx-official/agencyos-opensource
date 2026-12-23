import { prisma } from '../../shared/lib/prisma'
import { isBdEquivalent } from '@agencyos/types'
import { s3, R2_BUCKET } from '../../shared/lib/storage'
import { GetObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { enqueueMeetingTranscription } from './transcript.worker'
import { logger } from '../../shared/lib/logger'
import { roleWhereClause, sanitizeDbText } from './meetings.service'

export async function updateTranscript(id: string, transcript: string, keyOutcomes?: string) {
  const updateData: Record<string, string> = { transcript: sanitizeDbText(transcript) }
  if (keyOutcomes !== undefined) updateData.keyOutcomes = sanitizeDbText(keyOutcomes)

  return prisma.meeting.update({
    where: { id },
    data: updateData,
    select: { id: true, transcript: true, keyOutcomes: true, updatedAt: true },
  })
}

export async function generateTranscript(
  meetingId: string,
): Promise<'NO_RECORDING' | 'EXTRACTOR_UNAVAILABLE' | { transcriptStatus: 'PROCESSING' }> {
  const meeting = await prisma.meeting.findFirst({
    where: { id: meetingId, deletedAt: null },
    select: { recordingStorageKey: true, recordingMimeType: true, transcriptStatus: true },
  })
  if (!meeting?.recordingStorageKey) return 'NO_RECORDING'
  if (!process.env.EXTRACTOR_URL || !process.env.EXTRACTOR_SHARED_SECRET) {
    return 'EXTRACTOR_UNAVAILABLE'
  }
  if (meeting.transcriptStatus === 'PROCESSING') return { transcriptStatus: 'PROCESSING' }

  await prisma.meeting.update({
    where: { id: meetingId },
    data: { transcriptStatus: 'PROCESSING', transcriptError: null },
  })
  try {
    await enqueueMeetingTranscription({
      meetingId,
      storageKey: meeting.recordingStorageKey,
      // legacy rows have no stored mime; any video/* routes to ffmpeg-whisper and ffmpeg detects the real container.
      mimeType: meeting.recordingMimeType ?? 'video/mp4',
    })
  } catch (err) {
    await prisma.meeting.update({
      where: { id: meetingId },
      data: {
        transcriptStatus: 'FAILED',
        transcriptError: err instanceof Error ? err.message : String(err),
      },
    })
    throw err
  }
  return { transcriptStatus: 'PROCESSING' }
}

export async function getRecordingUrl(id: string, userId: string, role: string) {
  const meeting = await prisma.meeting.findFirst({
    where: { id, deletedAt: null, ...roleWhereClause(userId, role) },
    select: { recordingStorageKey: true },
  })
  if (!meeting?.recordingStorageKey) return null

  const command = new GetObjectCommand({ Bucket: R2_BUCKET, Key: meeting.recordingStorageKey })
  const url = await getSignedUrl(s3, command, { expiresIn: 3600 })
  return url
}

export async function deleteRecording(id: string, userId: string, role: string) {
  const meeting = await prisma.meeting.findFirst({
    where: isBdEquivalent(role)
      ? { id, deletedAt: null, createdById: userId }
      : role === 'OWNER'
        ? { id, deletedAt: null }
        : { id: '__forbidden__', deletedAt: null },
    select: { recordingStorageKey: true },
  })
  if (!meeting) return null

  const updated = await prisma.meeting.update({
    where: { id },
    data: {
      recordingStorageKey: null,
      recordingMimeType: null,
      transcript: null,
      keyOutcomes: null,
      transcriptStatus: 'NONE',
      transcriptError: null,
    },
  })
  if (meeting.recordingStorageKey) {
    await s3
      .send(new DeleteObjectCommand({ Bucket: R2_BUCKET, Key: meeting.recordingStorageKey }))
      .catch((err) =>
        logger.warn(
          { err, meetingId: id, storageKey: meeting.recordingStorageKey },
          'meeting recording delete object cleanup failed',
        ),
      )
  }
  return updated
}
