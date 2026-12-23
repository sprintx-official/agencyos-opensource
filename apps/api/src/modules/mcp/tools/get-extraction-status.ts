import { defineTool, makeError, makeOk, z } from '../mcp.tool-wrapper'
import { prisma } from '../../../shared/lib/prisma'
import { attachmentAccessWhere } from '../lib/attachment-access'

const inputSchema = z.object({ attachmentId: z.string().uuid() })

type Input = z.infer<typeof inputSchema>

interface Output {
  status: string
  extractor: string | null
  extractorVer: string | null
  detectedLang: string | null
  pages: number | null
  durationSec: number | null
  errorCode: string | null
  errorMessage: string | null
  manifestPreview: { main: boolean; transcript: boolean; figureCount: number; frameCount: number }
  figures: Array<{ id: string; page: number | null; caption: string | null }>
  frames: Array<{ timestampSec: number }>
  attemptCount: number
  queuedAt: string
  startedAt: string | null
  extractedAt: string | null
}

interface ManifestFigure {
  id?: string
  page?: number | null
  caption?: string | null
}
interface ManifestFrame {
  timestampSec?: number
}

export const getExtractionStatusTool = defineTool<Input, Output>({
  name: 'get_extraction_status',
  description:
    "Lightweight query for the extraction state of an attachment. Returns status, extractor info, manifest preview, error if any. Use this when planning ('which of these 12 files are ready to read?') without paying the cost of fetching content.",
  inputSchema,
  handler: async (input, ctx) => {
    const attachment = await prisma.attachment.findFirst({
      where: attachmentAccessWhere(ctx, input.attachmentId),
      select: { id: true, extraction: true },
    })
    if (!attachment) return makeError('not_found', 'Attachment not found or access denied')
    const ext = attachment.extraction
    if (!ext) {
      return makeOk({
        status: 'NOT_QUEUED',
        extractor: null,
        extractorVer: null,
        detectedLang: null,
        pages: null,
        durationSec: null,
        errorCode: null,
        errorMessage: null,
        manifestPreview: { main: false, transcript: false, figureCount: 0, frameCount: 0 },
        figures: [],
        frames: [],
        attemptCount: 0,
        queuedAt: new Date(0).toISOString(),
        startedAt: null,
        extractedAt: null,
      })
    }
    const manifest = (ext.manifest as Record<string, unknown> | null) ?? {}
    const rawFigures = Array.isArray(manifest.figures) ? (manifest.figures as ManifestFigure[]) : []
    const rawFrames = Array.isArray(manifest.frames) ? (manifest.frames as ManifestFrame[]) : []
    const figures = rawFigures
      .filter((f): f is ManifestFigure & { id: string } => typeof f.id === 'string')
      .map((f) => ({ id: f.id, page: f.page ?? null, caption: f.caption ?? null }))
    const frames = rawFrames
      .filter(
        (f): f is ManifestFrame & { timestampSec: number } => typeof f.timestampSec === 'number',
      )
      .map((f) => ({ timestampSec: f.timestampSec }))
    return makeOk({
      status: ext.status,
      extractor: ext.extractor ?? null,
      extractorVer: ext.extractorVer ?? null,
      detectedLang: ext.detectedLang ?? null,
      pages: ext.pages ?? null,
      durationSec: ext.durationSec ?? null,
      errorCode: ext.errorCode ?? null,
      errorMessage: ext.errorMessage ?? null,
      manifestPreview: {
        main: !!manifest.main,
        transcript: !!manifest.transcript,
        figureCount: figures.length,
        frameCount: frames.length,
      },
      figures,
      frames,
      attemptCount: ext.attemptCount,
      queuedAt: ext.queuedAt.toISOString(),
      startedAt: ext.startedAt?.toISOString() ?? null,
      extractedAt: ext.extractedAt?.toISOString() ?? null,
    })
  },
})
