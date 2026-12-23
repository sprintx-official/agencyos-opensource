import { GetObjectCommand } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { prisma } from '../../shared/lib/prisma'
import { logger } from '../../shared/lib/logger'
import { s3, R2_BUCKET } from '../../shared/lib/storage'
import { getBundleObjectText, presignBundleObject } from './r2-bundle'
import { contentDispositionHeader } from '../../shared/lib/content-disposition'

const VIEWER_PRESIGN_TTL_SEC = 3600

interface ManifestFigure {
  id: string
  path: string
  page?: number | null
  caption?: string | null
}

interface ManifestFrame {
  timestampSec: number
  path: string
}

export interface ExtractionContent {
  status: string
  extractor: string | null
  detectedLang: string | null
  pages: number | null
  durationSec: number | null
  wordCount: number | null
  errorCode: string | null
  errorMessage: string | null
  markdown: string | null
  markdownTooLarge: boolean
  transcript: string | null
  figures: Array<{ id: string; url: string; page: number | null; caption: string | null }>
  frames: Array<{ timestampSec: number; url: string }>
  originalUrl: string | null
}

export async function getExtraction(attachmentId: string) {
  return prisma.attachmentExtraction.findUnique({ where: { attachmentId } })
}

export async function getExtractionContent(
  attachmentId: string,
): Promise<ExtractionContent | null> {
  const attachment = await prisma.attachment.findUnique({
    where: { id: attachmentId },
    select: { id: true, storageKey: true, mimeType: true, fileName: true, extraction: true },
  })
  if (!attachment) return null

  const ext = attachment.extraction
  const originalUrl = await presignOriginal(
    attachment.storageKey,
    attachment.fileName,
    attachmentId,
  )

  if (!ext || ext.status !== 'EXTRACTED') {
    return {
      status: ext?.status ?? 'NOT_QUEUED',
      extractor: ext?.extractor ?? null,
      detectedLang: ext?.detectedLang ?? null,
      pages: ext?.pages ?? null,
      durationSec: ext?.durationSec ?? null,
      wordCount: ext?.wordCount ?? null,
      errorCode: ext?.errorCode ?? null,
      errorMessage: ext?.errorMessage ?? null,
      markdown: null,
      markdownTooLarge: false,
      transcript: null,
      figures: [],
      frames: [],
      originalUrl,
    }
  }

  const manifest = (ext.manifest as Record<string, unknown> | null) ?? {}
  const mainPath = typeof manifest['main'] === 'string' ? (manifest['main'] as string) : null
  const transcriptPath =
    typeof manifest['transcript'] === 'string' ? (manifest['transcript'] as string) : null

  let markdown: string | null = null
  let markdownTooLarge = false
  if (mainPath) {
    markdown = await getBundleObjectText(attachmentId, mainPath)
    if (markdown === null) markdownTooLarge = true
  }

  let transcript: string | null = null
  if (transcriptPath && transcriptPath !== mainPath) {
    transcript = await getBundleObjectText(attachmentId, transcriptPath)
  }

  const rawFigures = Array.isArray(manifest['figures'])
    ? (manifest['figures'] as ManifestFigure[])
    : []
  const figures = await Promise.all(
    rawFigures.map(async (f) => ({
      id: f.id,
      url: await presignBundleObject(attachmentId, f.path, VIEWER_PRESIGN_TTL_SEC),
      page: f.page ?? null,
      caption: f.caption ?? null,
    })),
  )

  const rawFrames = Array.isArray(manifest['frames']) ? (manifest['frames'] as ManifestFrame[]) : []
  const frames = await Promise.all(
    rawFrames.map(async (f) => ({
      timestampSec: f.timestampSec,
      url: await presignBundleObject(attachmentId, f.path, VIEWER_PRESIGN_TTL_SEC),
    })),
  )

  return {
    status: ext.status,
    extractor: ext.extractor,
    detectedLang: ext.detectedLang,
    pages: ext.pages,
    durationSec: ext.durationSec,
    wordCount: ext.wordCount,
    errorCode: ext.errorCode,
    errorMessage: ext.errorMessage,
    markdown,
    markdownTooLarge,
    transcript,
    figures,
    frames,
    originalUrl,
  }
}

async function presignOriginal(
  storageKey: string,
  fileName: string,
  attachmentId: string,
): Promise<string | null> {
  try {
    return await getSignedUrl(
      s3,
      new GetObjectCommand({
        Bucket: R2_BUCKET,
        Key: storageKey,
        ResponseContentDisposition: contentDispositionHeader('inline', fileName),
      }),
      { expiresIn: VIEWER_PRESIGN_TTL_SEC },
    )
  } catch (err) {
    logger.warn({ err, attachmentId }, 'failed to presign original')
    return null
  }
}
