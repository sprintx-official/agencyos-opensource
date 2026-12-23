import {
  AbortMultipartUploadCommand,
  CompleteMultipartUploadCommand,
  CreateMultipartUploadCommand,
  DeleteObjectCommand,
  HeadObjectCommand,
  UploadPartCommand,
} from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { randomUUID } from 'node:crypto'
import path from 'node:path'
import { MULTIPART_UPLOAD_PART_SIZE_BYTES } from '@agencyos/validation'
import { prisma } from '../../shared/lib/prisma'
import { checkConversationAccess } from '../../shared/lib/conversation-access'
import { logger } from '../../shared/lib/logger'
import { R2_BUCKET, s3 } from '../../shared/lib/storage'
import { enqueueAttachmentExtraction } from '../file-intelligence/worker'
import { boundedAttachmentFileSize, projectAttachmentFileSize } from './uploads.file-size'

type UploadActor = { userId: string; role: string }
type UploadIdentity = {
  messageId: string
  uploadId: string
  storageKey: string
}
type UploadFile = {
  fileName: string
  mimeType: string
  fileSize: number
}
type UploadPart = { partNumber: number; etag: string }

const AUTO_EXTRACTION_MAX_BYTES = 100 * 1024 * 1024

export class ImportAttachmentUploadError extends Error {
  constructor(
    public code: 'NOT_FOUND' | 'INVALID_UPLOAD' | 'INVALID_OBJECT' | 'STORAGE_ERROR',
    message: string,
  ) {
    super(message)
    this.name = 'ImportAttachmentUploadError'
  }
}

export async function initiateImportAttachmentUpload(
  messageId: string,
  file: UploadFile,
  actor: UploadActor,
) {
  await authorizeMessage(messageId, actor)
  const storageKey = importAttachmentStorageKey(messageId, actor.userId, file.fileName)
  const response = await s3.send(
    new CreateMultipartUploadCommand({
      Bucket: R2_BUCKET,
      Key: storageKey,
      ContentType: file.mimeType,
    }),
  )
  if (!response.UploadId) {
    throw new ImportAttachmentUploadError('STORAGE_ERROR', 'Storage did not create an upload')
  }
  return {
    uploadId: response.UploadId,
    storageKey,
    partSize: MULTIPART_UPLOAD_PART_SIZE_BYTES,
  }
}

export async function signImportAttachmentUploadPart(
  input: UploadIdentity & { partNumber: number },
  actor: UploadActor,
) {
  await authorizeMessage(input.messageId, actor)
  assertStorageKey(input, actor.userId)
  const command = new UploadPartCommand({
    Bucket: R2_BUCKET,
    Key: input.storageKey,
    UploadId: input.uploadId,
    PartNumber: input.partNumber,
  })
  return { url: await getSignedUrl(s3, command, { expiresIn: 900 }) }
}

export async function completeImportAttachmentUpload(
  input: UploadIdentity & UploadFile & { parts: UploadPart[] },
  actor: UploadActor,
) {
  const message = await authorizeMessage(input.messageId, actor)
  assertStorageKey(input, actor.userId)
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
      throw new ImportAttachmentUploadError(
        'INVALID_OBJECT',
        'Uploaded file does not match the declared file',
      )
    }
  } catch (err) {
    await deleteCompletedObject(input.storageKey)
    throw err
  }

  try {
    const attachment = await prisma.attachment.create({
      data: {
        fileName: input.fileName,
        fileSize: boundedAttachmentFileSize(input.fileSize),
        exactFileSize: String(input.fileSize),
        mimeType: input.mimeType,
        storageKey: input.storageKey,
        storageUrl: input.storageKey,
        fileType: detectFileType(input.mimeType),
        uploadedById: actor.userId,
        messageId: input.messageId,
        accountId: message.conversation.accountId ?? undefined,
        projectId: message.conversation.projectId ?? undefined,
      },
    })
    if (input.fileSize <= AUTO_EXTRACTION_MAX_BYTES) {
      await enqueueAttachmentExtraction({
        attachmentId: attachment.id,
        storageKey: attachment.storageKey,
        mimeType: attachment.mimeType,
        fileName: attachment.fileName,
        fileSize: input.fileSize,
      })
    }
    return projectAttachmentFileSize(attachment)
  } catch (err) {
    await deleteCompletedObject(input.storageKey)
    throw err
  }
}

export async function abortImportAttachmentUpload(input: UploadIdentity, actor: UploadActor) {
  await authorizeMessage(input.messageId, actor)
  assertStorageKey(input, actor.userId)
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

async function authorizeMessage(messageId: string, actor: UploadActor) {
  if (actor.role === 'CLIENT') {
    throw new ImportAttachmentUploadError('NOT_FOUND', 'Message not found')
  }
  const message = await prisma.message.findFirst({
    where: { id: messageId, deletedAt: null },
    select: {
      id: true,
      conversationId: true,
      conversation: {
        select: {
          type: true,
          accountId: true,
          projectId: true,
        },
      },
    },
  })
  if (!message || message.conversation.type !== 'IMPORTED') {
    throw new ImportAttachmentUploadError('NOT_FOUND', 'Message not found')
  }
  const access = await checkConversationAccess(
    actor.userId,
    actor.role,
    message.conversationId,
    'read',
  )
  if (!access.ok) throw new ImportAttachmentUploadError('NOT_FOUND', 'Message not found')
  return message
}

function assertStorageKey(input: Pick<UploadIdentity, 'messageId' | 'storageKey'>, userId: string) {
  if (!input.storageKey.startsWith(`attachments/imported/${input.messageId}/${userId}/`)) {
    throw new ImportAttachmentUploadError('INVALID_UPLOAD', 'Invalid attachment upload')
  }
}

function importAttachmentStorageKey(messageId: string, userId: string, fileName: string) {
  return `attachments/imported/${messageId}/${userId}/${randomUUID()}${path.extname(fileName)}`
}

export function detectFileType(mimeType: string) {
  if (mimeType.startsWith('image/')) return 'IMAGE' as const
  if (mimeType.startsWith('video/')) return 'VIDEO' as const
  if (mimeType.includes('spreadsheet') || mimeType.includes('excel')) return 'SPREADSHEET' as const
  if (
    mimeType.includes('pdf') ||
    mimeType.includes('document') ||
    mimeType.includes('presentation') ||
    mimeType.includes('msword') ||
    mimeType.startsWith('text/') ||
    mimeType.startsWith('audio/')
  ) {
    return 'DOCUMENT' as const
  }
  return 'OTHER' as const
}

async function deleteCompletedObject(storageKey: string) {
  await s3
    .send(new DeleteObjectCommand({ Bucket: R2_BUCKET, Key: storageKey }))
    .catch((err) => logger.warn({ err, storageKey }, 'import attachment cleanup failed'))
}
