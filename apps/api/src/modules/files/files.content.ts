import { GetObjectCommand } from '@aws-sdk/client-s3'
import type { Response } from 'express'
import type { ClientGateRequest } from '../../shared/middleware/client-gate'
import { logger } from '../../shared/lib/logger'
import { R2_BUCKET, s3 } from '../../shared/lib/storage'
import { isExternalAttachment } from '../gif-search/gif-search.service'
import { isStickerAttachment } from '../sticker-search/sticker-search.service'
import { canAccessFile } from './files.access.service'
import { getFileForDownload } from './files.list.service'

const DOCX_MIME_TYPE = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

export async function getFileContent(req: ClientGateRequest, res: Response): Promise<void> {
  try {
    const fileId = req.params.id as string
    const file = await getFileForDownload(fileId)
    if (!file) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'File not found' } })
      return
    }
    const { allowed } = await canAccessFile(
      req.user!.userId,
      fileId,
      req.user!.role,
      req.clientProjectIds,
    )
    if (!allowed) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'File not found' } })
      return
    }
    const supportsContent =
      (file.mimeType.startsWith('image/') && file.mimeType !== 'image/svg+xml') ||
      file.mimeType === 'application/pdf' ||
      file.mimeType === 'text/markdown' ||
      file.mimeType === 'text/x-markdown' ||
      file.mimeType === DOCX_MIME_TYPE
    if (
      !supportsContent ||
      isExternalAttachment(file.storageKey) ||
      isStickerAttachment(file.storageKey)
    ) {
      res.status(415).json({
        error: { code: 'UNSUPPORTED_MEDIA_TYPE', message: 'File content is unavailable' },
      })
      return
    }

    const object = await s3.send(
      new GetObjectCommand({
        Bucket: R2_BUCKET,
        Key: file.storageKey,
      }),
    )
    if (!object.Body) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'File content not found' } })
      return
    }

    const bytes = await object.Body.transformToByteArray()
    res.setHeader('Content-Type', file.mimeType)
    res.setHeader('Content-Length', bytes.byteLength.toString())
    res.setHeader('Cache-Control', 'private, max-age=300')
    res.send(Buffer.from(bytes))
  } catch (err) {
    logger.error(err)
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch file' } })
  }
}
