import {
  AbortMultipartUploadCommand,
  CompleteMultipartUploadCommand,
  CreateMultipartUploadCommand,
  DeleteObjectCommand,
  HeadObjectCommand,
  UploadPartCommand,
} from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { randomUUID } from 'crypto'
import type { Prisma } from '@prisma/client'
import { MEETING_RECORDING_PART_SIZE_BYTES } from '@agencyos/validation'
import { isBdEquivalent } from '@agencyos/types'
import { prisma } from '../../shared/lib/prisma'
import { logger } from '../../shared/lib/logger'
import { R2_BUCKET, s3 } from '../../shared/lib/storage'
import { findMeetingForEdit } from './meetings.service'

type UploadActor = {
  userId: string
  role: string
}

type UploadIdentity = {
  meetingId: string
  uploadId: string
  storageKey: string
}

type UploadFile = {
  fileName: string
  mimeType: string
  fileSize: number
}

type UploadPart = {
  partNumber: number
  etag: string
}

const extensionByMimeType: Record<string, string> = {
  'video/mp4': '.mp4',
  'video/webm': '.webm',
  'video/quicktime': '.mov',
  'video/x-msvideo': '.avi',
  'video/x-matroska': '.mkv',
  'audio/webm': '.webm',
  'audio/mp4': '.m4a',
}

export class MeetingRecordingUploadError extends Error {
  constructor(
    public code: 'NOT_FOUND' | 'INVALID_UPLOAD' | 'INVALID_OBJECT' | 'STORAGE_ERROR',
    message: string,
  ) {
    super(message)
    this.name = 'MeetingRecordingUploadError'
  }
}

async function authorizeMeeting(meetingId: string, actor: UploadActor) {
  if (actor.role !== 'OWNER' && !isBdEquivalent(actor.role)) {
    throw new MeetingRecordingUploadError('NOT_FOUND', 'Meeting not found')
  }

  const meeting = await findMeetingForEdit(meetingId, actor.userId, actor.role)
  if (!meeting) throw new MeetingRecordingUploadError('NOT_FOUND', 'Meeting not found')
  return meeting
}

function assertStorageKey(meetingId: string, storageKey: string) {
  if (!storageKey.startsWith(`recordings/${meetingId}/`)) {
    throw new MeetingRecordingUploadError('INVALID_UPLOAD', 'Invalid recording upload')
  }
}

async function deleteCompletedObject(meetingId: string, storageKey: string) {
  await s3
    .send(new DeleteObjectCommand({ Bucket: R2_BUCKET, Key: storageKey }))
    .catch((err) =>
      logger.warn({ err, meetingId, storageKey }, 'completed meeting recording cleanup failed'),
    )
}

export async function initiateMeetingRecordingUpload(
  meetingId: string,
  file: UploadFile,
  actor: UploadActor,
) {
  await authorizeMeeting(meetingId, actor)
  const extension = extensionByMimeType[file.mimeType]
  if (!extension) {
    throw new MeetingRecordingUploadError('INVALID_UPLOAD', 'Unsupported recording type')
  }

  const storageKey = `recordings/${meetingId}/${randomUUID()}${extension}`
  const response = await s3.send(
    new CreateMultipartUploadCommand({
      Bucket: R2_BUCKET,
      Key: storageKey,
      ContentType: file.mimeType,
    }),
  )
  if (!response.UploadId) {
    throw new MeetingRecordingUploadError('STORAGE_ERROR', 'Storage did not create an upload')
  }

  return {
    uploadId: response.UploadId,
    storageKey,
    partSize: MEETING_RECORDING_PART_SIZE_BYTES,
  }
}

export async function signMeetingRecordingPart(
  input: UploadIdentity & { partNumber: number },
  actor: UploadActor,
) {
  await authorizeMeeting(input.meetingId, actor)
  assertStorageKey(input.meetingId, input.storageKey)

  const command = new UploadPartCommand({
    Bucket: R2_BUCKET,
    Key: input.storageKey,
    UploadId: input.uploadId,
    PartNumber: input.partNumber,
  })
  const url = await getSignedUrl(s3, command, { expiresIn: 900 })
  return { url }
}

export async function completeMeetingRecordingUpload(
  input: UploadIdentity & UploadFile & { parts: UploadPart[] },
  actor: UploadActor,
  options: { onlyIfEmpty?: boolean } = {},
) {
  const meeting = await authorizeMeeting(input.meetingId, actor)
  assertStorageKey(input.meetingId, input.storageKey)

  await s3.send(
    new CompleteMultipartUploadCommand({
      Bucket: R2_BUCKET,
      Key: input.storageKey,
      UploadId: input.uploadId,
      MultipartUpload: {
        Parts: input.parts.map((part) => ({
          PartNumber: part.partNumber,
          ETag: part.etag,
        })),
      },
    }),
  )

  try {
    const object = await s3.send(
      new HeadObjectCommand({ Bucket: R2_BUCKET, Key: input.storageKey }),
    )
    if (object.ContentLength !== input.fileSize || object.ContentType !== input.mimeType) {
      throw new MeetingRecordingUploadError(
        'INVALID_OBJECT',
        'Uploaded recording does not match the declared file',
      )
    }
  } catch (err) {
    await deleteCompletedObject(input.meetingId, input.storageKey)
    throw err
  }

  let updated: Awaited<ReturnType<typeof prisma.meeting.update>>
  try {
    const data = {
      recordingStorageKey: input.storageKey,
      recordingMimeType: input.mimeType,
      transcript: null,
      keyOutcomes: null,
      transcriptStatus: 'NONE' as const,
      transcriptError: null,
    }
    const select = { id: true, recordingStorageKey: true, updatedAt: true } as const
    updated = options.onlyIfEmpty
      ? await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
          const attached = await tx.meeting.updateMany({
            where: {
              id: input.meetingId,
              deletedAt: null,
              recordingStorageKey: null,
              ...(actor.role === 'OWNER' ? {} : { createdById: actor.userId }),
            },
            data,
          })
          if (!attached.count) {
            throw new MeetingRecordingUploadError(
              'INVALID_UPLOAD',
              'Meeting already has a recording or is no longer available',
            )
          }
          return tx.meeting.findUnique({ where: { id: input.meetingId }, select })
        })
      : await prisma.meeting.update({ where: { id: input.meetingId }, data, select })
  } catch (err) {
    await deleteCompletedObject(input.meetingId, input.storageKey)
    throw err
  }

  if (meeting.recordingStorageKey && meeting.recordingStorageKey !== input.storageKey) {
    await s3
      .send(new DeleteObjectCommand({ Bucket: R2_BUCKET, Key: meeting.recordingStorageKey }))
      .catch((err) =>
        logger.warn(
          { err, meetingId: input.meetingId, storageKey: meeting.recordingStorageKey },
          'old meeting recording delete failed after replacement',
        ),
      )
  }

  return updated
}

export async function abortMeetingRecordingUpload(input: UploadIdentity, actor: UploadActor) {
  await authorizeMeeting(input.meetingId, actor)
  assertStorageKey(input.meetingId, input.storageKey)

  try {
    await s3.send(
      new AbortMultipartUploadCommand({
        Bucket: R2_BUCKET,
        Key: input.storageKey,
        UploadId: input.uploadId,
      }),
    )
  } catch (err) {
    const storageError = err as { name?: string; $metadata?: { httpStatusCode?: number } }
    if (storageError.name !== 'NoSuchUpload' && storageError.$metadata?.httpStatusCode !== 404) {
      throw err
    }
  }
}
