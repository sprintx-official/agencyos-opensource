import multer from 'multer'
import { prisma } from './prisma'
import { uploadFile, getPresignedUrl } from './storage'
import { isHeic, convertHeicToJpeg } from './heic'
import { needsAudioTranscode, transcodeToM4a } from './audio-transcode'
import { logger } from './logger'
import { enqueueAttachmentExtraction } from '../../modules/file-intelligence/worker'

export const chatUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 100 * 1024 * 1024 },
  defParamCharset: 'utf8',
})

function classifyFileType(mimetype: string): 'IMAGE' | 'VIDEO' | 'DOCUMENT' | 'OTHER' {
  if (mimetype.startsWith('image/')) return 'IMAGE'
  if (mimetype.startsWith('video/')) return 'VIDEO'
  if (
    mimetype === 'application/pdf' ||
    mimetype.includes('document') ||
    mimetype.includes('spreadsheet')
  )
    return 'DOCUMENT'
  return 'OTHER'
}

export async function uploadChatAttachment(params: {
  userId: string
  buffer: Buffer
  originalName: string
  mimetype: string
  size: number
  projectId?: string
  accountId?: string | null
}) {
  const { userId, projectId, accountId } = params
  let { buffer, originalName, mimetype, size } = params

  if (isHeic(mimetype, originalName)) {
    const out = await convertHeicToJpeg(buffer, originalName)
    buffer = out.buffer
    originalName = out.fileName
    mimetype = out.mimeType
    size = out.buffer.length
  }

  if (needsAudioTranscode(mimetype)) {
    const out = await transcodeToM4a(buffer, originalName)
    buffer = out.buffer
    originalName = out.fileName
    mimetype = out.mimeType
    size = out.buffer.length
  }

  const startedAt = Date.now()
  logger.info({ originalName, size }, 'chat upload: storing file')
  const { storageKey, storageUrl } = await uploadFile(buffer, originalName, mimetype, 'chat-files')
  logger.info({ storageKey, ms: Date.now() - startedAt }, 'chat upload: stored in R2')
  const fileType = classifyFileType(mimetype)

  const attachment = await prisma.attachment.create({
    data: {
      fileName: originalName,
      storageKey,
      storageUrl,
      mimeType: mimetype,
      fileSize: size,
      fileType,
      uploadedById: userId,
      projectId,
      accountId: accountId ?? undefined,
    },
  })

  void enqueueAttachmentExtraction({
    attachmentId: attachment.id,
    storageKey,
    mimeType: mimetype,
    fileName: originalName,
    fileSize: size,
  }).catch((err) => logger.warn({ err, attachmentId: attachment.id }, 'extraction enqueue failed'))

  const previewUrl = await getPresignedUrl(storageKey, mimetype)

  return {
    fileId: attachment.id,
    fileName: originalName,
    fileSize: size,
    mimeType: mimetype,
    fileType,
    previewUrl,
  }
}
