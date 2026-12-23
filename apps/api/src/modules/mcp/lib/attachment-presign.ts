import { GetObjectCommand } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { s3, R2_BUCKET } from '../../../shared/lib/storage'
import { contentDispositionHeader } from '../../../shared/lib/content-disposition'

const INLINE_SAFE_MIMES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
  'text/plain',
])

function isInlineSafeMime(mime: string | null | undefined): boolean {
  return !!mime && INLINE_SAFE_MIMES.has(mime.toLowerCase().split(';')[0].trim())
}

export async function presignAttachmentUrl(
  storageKey: string | null | undefined,
  fileName: string,
  mimeType: string | null | undefined,
): Promise<string | null> {
  if (!storageKey) return null
  try {
    const disposition = contentDispositionHeader(
      isInlineSafeMime(mimeType) ? 'inline' : 'attachment',
      fileName,
    )
    return await getSignedUrl(
      s3,
      new GetObjectCommand({
        Bucket: R2_BUCKET,
        Key: storageKey,
        ResponseContentDisposition: disposition,
      }),
      { expiresIn: 3600 },
    )
  } catch {
    return null
  }
}
