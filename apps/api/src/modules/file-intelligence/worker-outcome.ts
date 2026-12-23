import { prisma } from '../../shared/lib/prisma'
import { logger } from '../../shared/lib/logger'
import { recordAudit } from './audit.service'
import { getBundleObjectText } from './r2-bundle'

export const MAX_ATTEMPTS = 3
const SEARCH_BODY_MAX_BYTES = 200 * 1024

export function extractSummary(manifest: Record<string, unknown>): string | null {
  const summary = manifest['summary']
  const headings = manifest['mainHeadingText']
  const parts: string[] = []
  if (typeof headings === 'string') parts.push(headings)
  if (typeof summary === 'string') parts.push(summary)
  // Postgres text columns reject NUL bytes
  const joined = parts.join('\n\n').replaceAll('\u0000', '').trim()
  return joined.length > 0 ? joined.slice(0, 4000) : null
}

export async function readSearchBody(
  attachmentId: string,
  manifest: Record<string, unknown>,
): Promise<string | null> {
  const main = typeof manifest['main'] === 'string' ? (manifest['main'] as string) : null
  if (!main) return null
  const text = await getBundleObjectText(attachmentId, main, SEARCH_BODY_MAX_BYTES, true)
  if (!text) return null
  return text.replaceAll('\u0000', '').slice(0, SEARCH_BODY_MAX_BYTES)
}

export async function handleFailure(jobId: string, attachmentId: string, err: unknown) {
  const errorMessage = err instanceof Error ? err.message : String(err)
  const errorCode = classifyExtractionError(errorMessage)
  logger.error({ jobId, attachmentId, errorCode, errorMessage }, 'extraction failed')

  const ext = await prisma.attachmentExtraction.findUnique({ where: { attachmentId } })
  const attempts = ext?.attemptCount ?? 0
  const isTerminal = isPermanentError(errorCode) || attempts >= MAX_ATTEMPTS

  // Same race gate as the success path: only flip from PROCESSING.
  const updated = await prisma.attachmentExtraction.updateMany({
    where: { attachmentId, status: 'PROCESSING' },
    data: {
      status: isTerminal ? 'FAILED' : 'PENDING',
      errorCode,
      errorMessage,
    },
  })
  if (updated.count === 0) {
    logger.warn({ attachmentId, jobId }, 'extraction failed but row is no longer PROCESSING')
    return
  }

  await recordAudit({
    attachmentId,
    event: isTerminal ? 'failed' : 'retried',
    source: 'worker',
    errorCode,
    metadata: { jobId, attempts, errorMessage: errorMessage.slice(0, 500) },
  })
}

export function classifyExtractionError(msg: string): string {
  const m = msg.toLowerCase()
  if (m.includes('cancelled')) return 'cancelled_user'
  if (m.includes('encrypted') || m.includes('password')) return 'encrypted'
  if (m.includes('corrupt')) return 'corrupt_file'
  if (m.includes('too large') || m.includes('too_large')) return 'too_large'
  if (m.includes('timeout')) return 'timeout'
  if (
    m.includes('fetch failed') ||
    m.includes('failed to fetch') ||
    m.includes('econnrefused') ||
    m.includes('econnreset') ||
    m.includes('enotfound') ||
    m.includes('etimedout') ||
    m.includes('und_err') ||
    m.includes('network')
  ) {
    return 'network_error'
  }
  if (m.includes('501') || m.includes('not implemented') || m.includes('unsupported_mime')) {
    return 'unsupported_mime'
  }
  return 'extractor_crashed'
}

export function isExtractorConfigured(): boolean {
  return !!process.env.EXTRACTOR_URL && !!process.env.EXTRACTOR_SHARED_SECRET
}

function isPermanentError(code: string): boolean {
  return (
    code === 'unsupported_mime' ||
    code === 'too_large' ||
    code === 'corrupt_file' ||
    code === 'encrypted' ||
    code === 'cancelled_user'
  )
}
