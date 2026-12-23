import { prisma } from '../../shared/lib/prisma'
import { uploadFile } from '../../shared/lib/storage'
import { enqueueAttachmentExtraction } from '../file-intelligence/worker'
import { detectFileType } from './import-attachment-upload.service'
import { boundedAttachmentFileSize } from './uploads.file-size'

export async function storeImportedMessageAttachment(input: {
  messageId: string
  userId: string
  buffer: Buffer
  fileName: string
  mimeType: string
  accountId: string | null
  projectId: string | null
}) {
  const { storageKey, storageUrl } = await uploadFile(
    input.buffer,
    input.fileName,
    input.mimeType,
    `attachments/imported/${input.messageId}/${input.userId}`,
  )
  const attachment = await prisma.attachment.create({
    data: {
      fileName: input.fileName,
      fileSize: boundedAttachmentFileSize(input.buffer.length),
      exactFileSize: String(input.buffer.length),
      mimeType: input.mimeType,
      storageKey,
      storageUrl,
      fileType: detectFileType(input.mimeType),
      uploadedById: input.userId,
      messageId: input.messageId,
      accountId: input.accountId ?? undefined,
      projectId: input.projectId ?? undefined,
    },
    select: { id: true, fileName: true },
  })
  await enqueueAttachmentExtraction({
    attachmentId: attachment.id,
    storageKey,
    mimeType: input.mimeType,
    fileName: input.fileName,
    fileSize: input.buffer.length,
  })
  return attachment
}
