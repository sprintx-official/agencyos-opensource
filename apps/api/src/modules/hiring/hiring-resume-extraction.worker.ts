import type { Job, JobWithMetadata } from 'pg-boss'
import { prisma } from '../../shared/lib/prisma'
import { logger } from '../../shared/lib/logger'
import { extractorClient } from '../file-intelligence/extractor-client'
import { getBoss } from '../file-intelligence/queue'
import { classifyExtractionError } from '../file-intelligence/worker-outcome'
import { bundleKey, deleteBundle, getBundleObjectText } from '../file-intelligence/r2-bundle'

const QUEUE = 'hiring.resume.extract'
const MAX_ATTEMPTS = 3
const JOB_EXPIRE_SECONDS = 60 * 60

interface ResumeExtractionJob {
  extractionId: string
  candidateId: string
  sourceStorageKey: string
  mimeType: string
}

const artifactId = (extractionId: string) => `candidate-resume-${extractionId}`

export async function enqueueResumeExtraction(data: ResumeExtractionJob): Promise<void> {
  const boss = await getBoss()
  await boss.send(QUEUE, data, {
    priority: 10,
    retryLimit: MAX_ATTEMPTS - 1,
    retryDelay: 60,
    retryBackoff: true,
    expireInSeconds: JOB_EXPIRE_SECONDS,
    singletonKey: `${data.candidateId}:${data.sourceStorageKey}`,
  })
}

export async function startResumeExtractionWorker(): Promise<void> {
  const boss = await getBoss()
  await boss.createQueue(QUEUE)
  await boss.work<ResumeExtractionJob>(
    QUEUE,
    { batchSize: 1, includeMetadata: true },
    async (jobs) => {
      for (const job of jobs) await handleResumeExtractionJob(job)
    },
  )
  logger.info({ queue: QUEUE }, 'candidate CV extraction worker registered')
}

function isFinalAttempt(job: Job<ResumeExtractionJob> | JobWithMetadata<ResumeExtractionJob>) {
  const metadata = job as Partial<JobWithMetadata<ResumeExtractionJob>>
  if (typeof metadata.retryCount !== 'number' || typeof metadata.retryLimit !== 'number')
    return true
  return metadata.retryCount >= metadata.retryLimit
}

function safeErrorMessage(code: string): string {
  if (code === 'encrypted') return 'This CV is password-protected and cannot be extracted.'
  if (code === 'unsupported_mime') return 'This CV file type cannot be extracted.'
  if (code === 'too_large') return 'This CV is too large to extract.'
  if (code === 'corrupt_file') return 'This CV appears to be damaged and cannot be extracted.'
  return 'CV extraction failed. Retry the extraction.'
}

export async function handleResumeExtractionJob(
  job: Job<ResumeExtractionJob> | JobWithMetadata<ResumeExtractionJob>,
): Promise<void> {
  const { extractionId, sourceStorageKey, mimeType } = job.data
  const bundleId = artifactId(extractionId)
  const current = await prisma.candidateResumeExtraction.findUnique({
    where: { id: extractionId },
    include: { candidate: { select: { resumeStorageKey: true } } },
  })
  if (!current || current.sourceStorageKey !== sourceStorageKey) return
  if (current.candidate.resumeStorageKey !== sourceStorageKey) {
    await deleteBundle(bundleId).catch(() => undefined)
    return
  }

  const processing = await prisma.candidateResumeExtraction.updateMany({
    where: { id: extractionId, sourceStorageKey, status: 'PENDING' },
    data: { status: 'PROCESSING', startedAt: new Date(), errorCode: null, errorMessage: null },
  })
  if (processing.count === 0) return

  try {
    const result = await extractorClient.extract({
      attachmentId: bundleId,
      storageKey: sourceStorageKey,
      mimeType,
      jobId: `pgboss-${bundleId}`,
      options: { outputMode: 'markdown-only' },
    })
    const main = typeof result.manifest?.main === 'string' ? result.manifest.main : null
    if (!main) throw new Error('extractor returned no Markdown artifact')
    if ((await getBundleObjectText(bundleId, main, 1024 * 1024)) === null) {
      throw new Error('extracted Markdown is unreadable')
    }

    const latest = await prisma.candidateResumeExtraction.findUnique({
      where: { id: extractionId },
      include: { candidate: { select: { resumeStorageKey: true } } },
    })
    if (!latest || latest.candidate.resumeStorageKey !== sourceStorageKey) {
      await deleteBundle(bundleId).catch(() => undefined)
      return
    }

    const published = await prisma.candidateResumeExtraction.updateMany({
      where: { id: extractionId, sourceStorageKey, status: 'PROCESSING' },
      data: {
        status: 'EXTRACTED',
        markdownStorageKey: bundleKey(bundleId, main),
        extractor: result.extractor,
        extractorVer: result.extractor_ver,
        extractedAt: new Date(),
        errorCode: null,
        errorMessage: null,
      },
    })
    if (published.count === 0) await deleteBundle(bundleId).catch(() => undefined)
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    const errorCode = classifyExtractionError(message)
    await prisma.candidateResumeExtraction.updateMany({
      where: { id: extractionId, status: 'PROCESSING' },
      data: {
        status: isFinalAttempt(job) ? 'FAILED' : 'PENDING',
        errorCode,
        errorMessage: safeErrorMessage(errorCode),
      },
    })
    logger.error({ err, extractionId, errorCode }, 'candidate CV extraction failed')
    throw err
  }
}
