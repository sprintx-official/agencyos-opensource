import convert from 'heic-convert'
import path from 'path'
import { logger } from './logger'

const HEIC_MIME_TYPES = new Set([
  'image/heic',
  'image/heif',
  'image/heic-sequence',
  'image/heif-sequence',
])

const HEIC_EXTENSIONS = new Set(['.heic', '.heif'])

export function isHeic(mimeType: string, fileName: string): boolean {
  if (HEIC_MIME_TYPES.has(mimeType.toLowerCase())) return true
  return HEIC_EXTENSIONS.has(path.extname(fileName).toLowerCase())
}

export async function convertHeicToJpeg(
  buffer: Buffer,
  fileName: string,
): Promise<{ buffer: Buffer; fileName: string; mimeType: string }> {
  try {
    const output = await convert({
      buffer: buffer as unknown as ArrayBufferLike,
      format: 'JPEG',
      quality: 0.85,
    })
    const base = path.basename(fileName, path.extname(fileName))
    return {
      buffer: Buffer.from(output),
      fileName: `${base}.jpg`,
      mimeType: 'image/jpeg',
    }
  } catch (err) {
    logger.error({ err, fileName }, 'HEIC conversion failed; storing original bytes')
    return { buffer, fileName, mimeType: 'image/heic' }
  }
}
