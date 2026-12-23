import { GetObjectCommand } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { s3, R2_BUCKET } from '../../shared/lib/storage'
import { contentDispositionHeader } from '../../shared/lib/content-disposition'
import { notFound } from '../../shared/lib/http-error'
import { isExternalAttachment } from '../gif-search/gif-search.service'
import { isStickerAttachment } from '../sticker-search/sticker-search.service'
import { getFileForDownload } from './files.list.service'

const URL_TTL_SECONDS = 3600
const INLINE_PREVIEW_TYPES = /^(image\/(?!svg)|video\/|audio\/|application\/pdf$|text\/plain$)/

export async function resolveFileUrl(
  fileId: string,
  kind: 'download' | 'preview',
): Promise<{ url: string; expiresAt: string | null }> {
  const file = await getFileForDownload(fileId)
  if (!file) throw notFound('File not found')

  if (
    (isExternalAttachment(file.storageKey) || isStickerAttachment(file.storageKey)) &&
    file.storageUrl
  ) {
    return { url: file.storageUrl, expiresAt: null }
  }

  const inline = kind === 'preview' && INLINE_PREVIEW_TYPES.test(file.mimeType)
  const command = new GetObjectCommand({
    Bucket: R2_BUCKET,
    Key: file.storageKey,
    ResponseContentDisposition: contentDispositionHeader(
      inline ? 'inline' : 'attachment',
      file.fileName,
    ),
    ...(kind === 'preview' && {
      ResponseContentType: inline ? file.mimeType : 'application/octet-stream',
    }),
  })
  const url = await getSignedUrl(s3, command, { expiresIn: URL_TTL_SECONDS })
  return { url, expiresAt: new Date(Date.now() + URL_TTL_SECONDS * 1000).toISOString() }
}
