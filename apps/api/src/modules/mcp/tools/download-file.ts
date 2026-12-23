import { defineTool, makeError, makeOk, z } from '../mcp.tool-wrapper'
import { prisma } from '../../../shared/lib/prisma'
import { attachmentAccessWhere } from '../lib/attachment-access'
import { GetObjectCommand } from '@aws-sdk/client-s3'
import { s3, R2_BUCKET } from '../../../shared/lib/storage'
import { contentDispositionHeader } from '../../../shared/lib/content-disposition'
import { getBundleObjectText, getBundleObjectBytes } from '../../file-intelligence/r2-bundle'

const MAX_RAW_BYTES = 2 * 1024 * 1024

const inputSchema = z.object({
  attachmentId: z.string().uuid(),
  resource: z
    .union([
      z.literal('main'),
      z.literal('transcript'),
      z.literal('raw'),
      z.string().regex(/^figure-\d{3,}$/),
      z.string().regex(/^frame:\d+$/),
      z.string().regex(/^page:\d+$/),
    ])
    .default('main'),
})

type Input = z.infer<typeof inputSchema>

interface ManifestPreview {
  main: boolean
  transcript: boolean
  figureCount: number
  frameCount: number
}

type Output = {
  status: 'EXTRACTED' | 'PENDING' | 'PROCESSING' | 'FAILED' | 'CANCELLED' | 'UNSUPPORTED'
  kind: 'text' | 'image' | 'binary' | 'none'
  content: string | null
  mimeType?: string
  manifestPreview: ManifestPreview
  detectedLang: string | null
  warning?: string
  errorCode?: string
  errorMessage?: string
  fallback?: { presignedUrl: string }
}

export const downloadFileTool = defineTool<Input, Output>({
  name: 'download_file',
  description:
    "Read content for an attachment. resource defaults to 'main' (extracted markdown). Use 'figure-NNN' for embedded figures (returned as base64 image), 'frame:S' for video frame at S seconds, 'page:N' for a specific page, 'transcript' for audio/video transcript, 'raw' for original bytes (small files only; ≤2MB inline, otherwise presigned URL). Status field is honest: PENDING/PROCESSING/FAILED/UNSUPPORTED tells you why content might be missing — do NOT silently skip and assume the file is unread.",
  inputSchema,
  handler: async (input, ctx) => {
    const attachment = await prisma.attachment.findFirst({
      where: attachmentAccessWhere(ctx, input.attachmentId),
      select: {
        id: true,
        fileName: true,
        mimeType: true,
        fileSize: true,
        storageKey: true,
        extraction: true,
      },
    })

    if (!attachment) return makeError('not_found', 'Attachment not found or access denied')

    const ext = attachment.extraction
    const manifest = (ext?.manifest as Record<string, unknown> | null) ?? {}
    const figures = Array.isArray(manifest.figures)
      ? (manifest.figures as Array<Record<string, unknown>>)
      : []
    const frames = Array.isArray(manifest.frames)
      ? (manifest.frames as Array<Record<string, unknown>>)
      : []
    const manifestPreview: ManifestPreview = {
      main: !!manifest.main,
      transcript: !!manifest.transcript,
      figureCount: figures.length,
      frameCount: frames.length,
    }

    // No extraction record → not yet enqueued (legacy file). Surface honestly.
    if (!ext) {
      return makeOk({
        status: 'PENDING',
        kind: 'none',
        content: null,
        manifestPreview,
        detectedLang: null,
        warning: 'No extraction has been started. Call request_extraction to queue it.',
      })
    }

    if (ext.status !== 'EXTRACTED') {
      const out: Output = {
        status: ext.status as Output['status'],
        kind: 'none',
        content: null,
        manifestPreview,
        detectedLang: ext.detectedLang ?? null,
        warning: warningFor(ext.status),
      }
      if (ext.status === 'FAILED') {
        out.errorCode = ext.errorCode ?? undefined
        out.errorMessage = ext.errorMessage ?? undefined
        if (attachment.storageKey) {
          out.fallback = {
            presignedUrl: await presignOriginal(attachment.storageKey, attachment.fileName),
          }
        }
      }
      return makeOk(out)
    }

    // EXTRACTED — serve based on resource
    const r = input.resource

    if (r === 'main') {
      const text = manifest.main
        ? await getBundleObjectText(input.attachmentId, manifest.main as string)
        : null
      return makeOk({
        status: 'EXTRACTED',
        kind: text ? 'text' : 'none',
        content: text,
        mimeType: 'text/markdown',
        manifestPreview,
        detectedLang: ext.detectedLang ?? null,
      })
    }

    if (r === 'transcript') {
      const text = manifest.transcript
        ? await getBundleObjectText(input.attachmentId, manifest.transcript as string)
        : null
      return makeOk({
        status: 'EXTRACTED',
        kind: text ? 'text' : 'none',
        content: text,
        mimeType: 'text/markdown',
        manifestPreview,
        detectedLang: ext.detectedLang ?? null,
      })
    }

    if (typeof r === 'string' && r.startsWith('figure-')) {
      const fig = figures.find((f) => f.id === r)
      if (!fig) return makeError('not_found', `Figure ${r} not in manifest`)
      const bytes = await getBundleObjectBytes(
        input.attachmentId,
        fig.path as string,
        MAX_RAW_BYTES,
      )
      return makeOk({
        status: 'EXTRACTED',
        kind: 'image',
        content: bytes ? bytes.toString('base64') : null,
        mimeType: 'image/png',
        manifestPreview,
        detectedLang: ext.detectedLang ?? null,
      })
    }

    if (typeof r === 'string' && r.startsWith('frame:')) {
      const sec = parseInt(r.split(':')[1] ?? '0', 10)
      const frame = frames.find((f) => Number(f.timestampSec) === sec)
      if (!frame) return makeError('not_found', `Frame at ${sec}s not in manifest`)
      const bytes = await getBundleObjectBytes(
        input.attachmentId,
        frame.path as string,
        MAX_RAW_BYTES,
      )
      return makeOk({
        status: 'EXTRACTED',
        kind: 'image',
        content: bytes ? bytes.toString('base64') : null,
        mimeType: 'image/jpeg',
        manifestPreview,
        detectedLang: ext.detectedLang ?? null,
      })
    }

    if (typeof r === 'string' && r.startsWith('page:')) {
      // Page-level slicing operates on main.md + structured.json; v1 returns the whole main
      // with a hint. Future: split structured.json by pageMap and return only that page.
      const text = manifest.main
        ? await getBundleObjectText(input.attachmentId, manifest.main as string)
        : null
      return makeOk({
        status: 'EXTRACTED',
        kind: text ? 'text' : 'none',
        content: text,
        mimeType: 'text/markdown',
        manifestPreview,
        detectedLang: ext.detectedLang ?? null,
        warning: 'Page-level slicing not yet implemented; returning full document.',
      })
    }

    if (r === 'raw') {
      if (attachment.fileSize > MAX_RAW_BYTES) {
        return makeOk({
          status: 'EXTRACTED',
          kind: 'none',
          content: null,
          manifestPreview,
          detectedLang: ext.detectedLang ?? null,
          warning: `Original is ${attachment.fileSize} bytes, larger than the ${MAX_RAW_BYTES}-byte inline limit. Use the presigned URL.`,
          fallback: {
            presignedUrl: await presignOriginal(attachment.storageKey, attachment.fileName),
          },
        })
      }
      const obj = await s3.send(
        new GetObjectCommand({ Bucket: R2_BUCKET, Key: attachment.storageKey }),
      )
      if (!obj.Body) return makeError('internal_error', 'R2 returned empty body')
      const chunks: Buffer[] = []
      for await (const c of obj.Body as AsyncIterable<Uint8Array>) chunks.push(Buffer.from(c))
      const buf = Buffer.concat(chunks)
      const text = isTextMime(attachment.mimeType)
      return makeOk({
        status: 'EXTRACTED',
        kind: text ? 'text' : 'binary',
        content: text ? buf.toString('utf-8') : buf.toString('base64'),
        mimeType: attachment.mimeType,
        manifestPreview,
        detectedLang: ext.detectedLang ?? null,
      })
    }

    return makeError('invalid_input', `Unknown resource: ${String(r)}`)
  },
})

function warningFor(status: string): string {
  switch (status) {
    case 'PENDING':
      return 'Extraction is queued but not yet started.'
    case 'PROCESSING':
      return 'Extraction is in progress. Check back shortly or call get_extraction_status.'
    case 'CANCELLED':
      return 'Extraction was cancelled. Use request_extraction to retry.'
    case 'UNSUPPORTED':
      return 'This file format is not supported by the extractor.'
    default:
      return 'Content not available for this attachment.'
  }
}

function isTextMime(mime: string): boolean {
  if (!mime) return false
  if (mime.startsWith('text/')) return true
  if (mime === 'application/json' || mime === 'application/xml' || mime === 'application/yaml')
    return true
  if (mime.endsWith('+json') || mime.endsWith('+xml')) return true
  return false
}

async function presignOriginal(storageKey: string, fileName: string): Promise<string> {
  const { getSignedUrl } = await import('@aws-sdk/s3-request-presigner')
  const cmd = new GetObjectCommand({
    Bucket: R2_BUCKET,
    Key: storageKey,
    ResponseContentDisposition: contentDispositionHeader('attachment', fileName),
  })
  return getSignedUrl(s3, cmd, { expiresIn: 3600 })
}
