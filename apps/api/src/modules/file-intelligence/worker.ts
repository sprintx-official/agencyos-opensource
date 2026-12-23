import type { Job } from 'pg-boss'
import type { Prisma } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { logger } from '../../shared/lib/logger'
import { extractorClient } from './extractor-client'
import { recordAudit } from './audit.service'
import {
  getBoss,
  QUEUES,
  QUEUE_CONCURRENCY,
  queueForMime,
  PRIORITY,
  type ExtractionJobData,
} from './queue'
import {
  MAX_ATTEMPTS,
  extractSummary,
  readSearchBody,
  handleFailure,
  isExtractorConfigured,
} from './worker-outcome'

export { isExtractorConfigured, classifyExtractionError } from './worker-outcome'

// retryBackoff grows from this 60s seed (next retries ~5m, ~30m)
const INITIAL_RETRY_DELAY_SEC = 60

async function handleJob(job: Job<ExtractionJobData>) {
  const { attachmentId, storageKey, mimeType } = job.data
  // Must match the jobId cancelExtraction writes
  const jobId = `pgboss-${attachmentId}`
  logger.info({ attachmentId, jobId, mimeType }, 'extraction starting')

  const claimed = await prisma.attachmentExtraction.updateMany({
    where: { attachmentId, status: 'PENDING' },
    data: { status: 'PROCESSING', startedAt: new Date(), attemptCount: { increment: 1 } },
  })
  if (claimed.count === 0) {
    logger.warn(
      { attachmentId, jobId },
      'extraction no longer PENDING; skipping job (likely cancelled)',
    )
    return
  }
  await recordAudit({
    attachmentId,
    event: 'started',
    source: 'worker',
    metadata: { jobId, queue: job.name },
  })

  try {
    const result = await extractorClient.extract({
      attachmentId,
      storageKey,
      mimeType,
      jobId,
    })

    const searchBody = await readSearchBody(attachmentId, result.manifest)

    // Gate by status=PROCESSING so a concurrent cancel wins.
    const updated = await prisma.attachmentExtraction.updateMany({
      where: { attachmentId, status: 'PROCESSING' },
      data: {
        status: 'EXTRACTED',
        extractor: result.extractor,
        extractorVer: result.extractor_ver,
        bundleRoot: result.bundle_root,
        manifest: result.manifest as Prisma.InputJsonValue,
        pages: result.pages ?? undefined,
        durationSec: result.duration_sec ?? undefined,
        wordCount: result.word_count ?? undefined,
        detectedLang: result.detected_lang ?? undefined,
        detectedLangConf: result.detected_lang_conf ?? undefined,
        searchExcerpt: extractSummary(result.manifest),
        searchBody,
        extractedAt: new Date(),
        errorCode: null,
        errorMessage: null,
      },
    })

    if (updated.count === 0) {
      logger.warn(
        { attachmentId, jobId },
        'extraction completed but row is no longer PROCESSING (cancel/reset raced)',
      )
      // Bundle stays in R2 for cancelExtraction's deleteBundle to clean up
      return
    }

    await recordAudit({
      attachmentId,
      event: 'succeeded',
      source: 'worker',
      extractor: result.extractor,
      extractorVer: result.extractor_ver,
      metadata: {
        jobId,
        pages: result.pages,
        durationSec: result.duration_sec,
        wordCount: result.word_count,
      },
    })

    if (result.extractor === 'archive') {
      await enqueueArchiveChildren(attachmentId, result.manifest)
    }
  } catch (err) {
    await handleFailure(jobId, attachmentId, err)
    throw err // pg-boss will retry per its policy
  }
}

const MAX_ARCHIVE_DEPTH = 5

interface ManifestEntry {
  childAttachmentId: string
  fileName: string
  mimeType: string
  byteSize: number
  storageKey: string
}

// Depth is almost always 0 or 1 and capped at MAX_ARCHIVE_DEPTH
async function archiveDepthOf(attachmentId: string): Promise<number> {
  let depth = 0
  let cursor: string | null = attachmentId
  while (cursor && depth <= MAX_ARCHIVE_DEPTH) {
    const row = (await prisma.attachment.findUnique({
      where: { id: cursor },
      select: { parentAttachmentId: true },
    })) as { parentAttachmentId: string | null } | null
    cursor = row?.parentAttachmentId ?? null
    if (cursor) depth++
  }
  return depth
}

async function enqueueArchiveChildren(
  parentAttachmentId: string,
  manifest: Record<string, unknown>,
) {
  const entries = (manifest['entries'] as ManifestEntry[] | undefined) ?? []
  if (entries.length === 0) return

  const depth = await archiveDepthOf(parentAttachmentId)
  if (depth >= MAX_ARCHIVE_DEPTH) {
    logger.warn(
      { parentAttachmentId, depth, entryCount: entries.length },
      'archive depth limit reached; skipping child Attachment creation',
    )
    return
  }

  const parent = (await prisma.attachment.findUnique({
    where: { id: parentAttachmentId },
    select: {
      uploadedById: true,
      messageId: true,
      projectId: true,
      accountId: true,
      deliverableId: true,
      taskId: true,
      docId: true,
    },
  })) as {
    uploadedById: string
    messageId: string | null
    projectId: string | null
    accountId: string | null
    deliverableId: string | null
    taskId: string | null
    docId: string | null
  } | null
  if (!parent) {
    logger.warn({ parentAttachmentId }, 'archive parent not found; cannot create children')
    return
  }

  const existingChildren = (await prisma.attachment.findMany({
    where: { parentAttachmentId },
    select: { storageKey: true },
  })) as Array<{ storageKey: string }>
  const existingStorageKeys = new Set(existingChildren.map((c) => c.storageKey))

  for (const entry of entries) {
    if (!entry.storageKey || !entry.fileName) continue
    if (existingStorageKeys.has(entry.storageKey)) continue
    const child = await prisma.attachment.create({
      data: {
        fileName: entry.fileName,
        fileSize: entry.byteSize ?? 0,
        mimeType: entry.mimeType || 'application/octet-stream',
        storageKey: entry.storageKey,
        uploadedById: parent.uploadedById,
        messageId: parent.messageId,
        projectId: parent.projectId,
        accountId: parent.accountId,
        deliverableId: parent.deliverableId,
        taskId: parent.taskId,
        docId: parent.docId,
        parentAttachmentId,
      },
      select: { id: true, storageKey: true, mimeType: true, fileName: true, fileSize: true },
    })
    await prisma.attachmentExtraction.create({
      data: { attachmentId: child.id, status: 'PENDING', extractor: 'pending' },
    })
    await enqueueExtraction({
      attachmentId: child.id,
      storageKey: child.storageKey,
      mimeType: child.mimeType,
      fileName: child.fileName,
      fileSize: child.fileSize,
      parentAttachmentId,
      priority: PRIORITY.background,
    })
    await recordAudit({
      attachmentId: child.id,
      event: 'queued',
      source: 'archive-child',
      metadata: { parentAttachmentId },
    })
  }

  logger.info(
    { parentAttachmentId, entryCount: entries.length, depth },
    'archive children created and enqueued',
  )
}

export async function startWorkers(): Promise<void> {
  const boss = await getBoss()
  for (const queue of Object.values(QUEUES)) {
    // pg-boss v10 requires createQueue (idempotent) before send()/work()
    await boss.createQueue(queue)
    await boss.work<ExtractionJobData>(
      queue,
      { batchSize: QUEUE_CONCURRENCY[queue] },
      async (jobs) => {
        for (const job of jobs) {
          try {
            await handleJob(job)
          } catch (err) {
            await boss.fail(queue, job.id, {
              message: err instanceof Error ? err.message : String(err),
            })
          }
        }
      },
    )
    const size = await boss.getQueueSize(queue).catch(() => -1)
    logger.info(
      { queue, concurrency: QUEUE_CONCURRENCY[queue], pending: size },
      'extraction worker registered',
    )
  }
}

export async function enqueueExtraction(args: {
  attachmentId: string
  storageKey: string
  mimeType: string
  fileName: string
  fileSize: number
  parentAttachmentId?: string
  priority?: number
}): Promise<string | null> {
  if (!isExtractorConfigured()) return null
  const boss = await getBoss()
  const queue = queueForMime(args.mimeType)
  const jobId = await boss.send(
    queue,
    {
      attachmentId: args.attachmentId,
      storageKey: args.storageKey,
      mimeType: args.mimeType,
      fileName: args.fileName,
      fileSize: args.fileSize,
      parentAttachmentId: args.parentAttachmentId,
    },
    {
      priority: args.priority ?? PRIORITY.uploadFresh,
      retryLimit: MAX_ATTEMPTS - 1,
      retryDelay: INITIAL_RETRY_DELAY_SEC,
      retryBackoff: true,
      // One in-flight job per attachment: retries during a running job become no-ops
      singletonKey: args.attachmentId,
    },
  )
  // null means singletonKey dedup matched an in-flight job: a no-op, not a failure
  if (!jobId) {
    logger.debug({ attachmentId: args.attachmentId }, 'enqueue deduped (job already in flight)')
    return null
  }
  return jobId
}

export async function enqueueAttachmentExtraction(args: {
  attachmentId: string
  storageKey: string
  mimeType: string
  fileName: string
  fileSize: number
  parentAttachmentId?: string
  priority?: number
}): Promise<void> {
  if (!isExtractorConfigured()) {
    logger.debug(
      { attachmentId: args.attachmentId },
      'skipping extraction enqueue because extractor is not configured',
    )
    return
  }
  try {
    await prisma.attachmentExtraction.create({
      data: { attachmentId: args.attachmentId, status: 'PENDING', extractor: 'pending' },
    })
    await enqueueExtraction(args)
  } catch (err) {
    logger.warn({ err, attachmentId: args.attachmentId }, 'failed to enqueue extraction')
  }
}
