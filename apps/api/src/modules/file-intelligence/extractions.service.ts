import { Prisma } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { logger } from '../../shared/lib/logger'
import { recordAudit } from './audit.service'
import { deleteBundle } from './r2-bundle'
import { extractorClient } from './extractor-client'
import { enqueueExtraction } from './worker'
import { PRIORITY } from './queue'

export interface QueueDashboard {
  pending: number
  processing: number
  failedLast24h: number
  extractedToday: number
  perFormat: { extractor: string; count: number }[]
}

export async function getQueueDashboard(): Promise<QueueDashboard> {
  const now = new Date()
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const dayAgo = new Date(now.getTime() - 24 * 3600 * 1000)

  const [pending, processing, failedLast24h, extractedToday, perFormatRaw] = await Promise.all([
    prisma.attachmentExtraction.count({ where: { status: 'PENDING' } }),
    prisma.attachmentExtraction.count({ where: { status: 'PROCESSING' } }),
    // FAILED rows leave extractedAt null, so gate by startedAt
    prisma.attachmentExtraction.count({
      where: { status: 'FAILED', startedAt: { gte: dayAgo } },
    }),
    prisma.attachmentExtraction.count({
      where: { status: 'EXTRACTED', extractedAt: { gte: todayStart } },
    }),
    prisma.attachmentExtraction.groupBy({
      by: ['extractor'],
      where: { status: 'EXTRACTED' },
      _count: { _all: true },
    }),
  ])

  return {
    pending,
    processing,
    failedLast24h,
    extractedToday,
    perFormat: perFormatRaw.map((r: { extractor: string; _count: { _all: number } }) => ({
      extractor: r.extractor,
      count: r._count._all,
    })),
  }
}

export async function listRecentFailures(limit = 50) {
  return prisma.attachmentExtraction.findMany({
    where: { status: 'FAILED' },
    orderBy: { startedAt: 'desc' },
    take: limit,
    include: {
      attachment: {
        select: {
          id: true,
          fileName: true,
          mimeType: true,
          fileSize: true,
          accountId: true,
          projectId: true,
        },
      },
    },
  })
}

export async function retryExtraction(attachmentId: string, actorUserId: string) {
  const attachment = await prisma.attachment.findUnique({ where: { id: attachmentId } })
  if (!attachment) throw new Error('attachment not found')

  // Reset attemptCount so a manual retry gets the full retry budget
  await prisma.attachmentExtraction.update({
    where: { attachmentId },
    data: {
      status: 'PENDING',
      errorCode: null,
      errorMessage: null,
      attemptCount: 0,
    },
  })
  await recordAudit({
    attachmentId,
    event: 'retried',
    source: 'manual',
    actorUserId,
  })
  await enqueueExtraction({
    attachmentId,
    storageKey: attachment.storageKey,
    mimeType: attachment.mimeType,
    fileName: attachment.fileName,
    fileSize: attachment.fileSize,
    priority: PRIORITY.user,
  })
}

export async function cancelExtraction(attachmentId: string, actorUserId: string) {
  const ext = await prisma.attachmentExtraction.findUnique({ where: { attachmentId } })
  if (!ext) throw new Error('extraction not found')
  if (ext.status !== 'PENDING' && ext.status !== 'PROCESSING') {
    throw new Error(`cannot cancel from status ${ext.status}`)
  }

  // The sidecar keys its cancellation flag on this id; the worker passes the same string to /extract
  await extractorClient.cancel(`pgboss-${attachmentId}`).catch(() => {})

  await prisma.attachmentExtraction.update({
    where: { attachmentId },
    data: { status: 'CANCELLED', cancelledAt: new Date() },
  })
  await recordAudit({ attachmentId, event: 'cancelled', source: 'manual', actorUserId })
}

export async function reextractOne(attachmentId: string, actorUserId: string) {
  const attachment = await prisma.attachment.findUnique({ where: { id: attachmentId } })
  if (!attachment) throw new Error('attachment not found')

  // Enqueue before deleting the old bundle, or a failed enqueue leaves PENDING with no bundle
  await prisma.attachmentExtraction.upsert({
    where: { attachmentId },
    update: {
      status: 'PENDING',
      errorCode: null,
      errorMessage: null,
      manifest: {},
      bundleRoot: null,
      attemptCount: 0,
    },
    create: { attachmentId, status: 'PENDING', extractor: 'pending' },
  })
  await enqueueExtraction({
    attachmentId,
    storageKey: attachment.storageKey,
    mimeType: attachment.mimeType,
    fileName: attachment.fileName,
    fileSize: attachment.fileSize,
    priority: PRIORITY.user,
  })
  await deleteBundle(attachmentId).catch((err) =>
    logger.warn({ err, attachmentId }, 'old bundle delete failed (worker will overwrite)'),
  )
  await recordAudit({ attachmentId, event: 'reextracted', source: 'manual', actorUserId })
}

interface AttachmentForQueue {
  id: string
  storageKey: string
  mimeType: string
  fileName: string
  fileSize: number
}

export async function makeProjectAiReady(projectId: string, actorUserId: string): Promise<number> {
  const attachments = (await prisma.attachment.findMany({
    where: {
      deletedAt: null,
      OR: [{ projectId }, { deliverable: { projectId } }, { task: { projectId } }],
    },
    select: { id: true, storageKey: true, mimeType: true, fileName: true, fileSize: true },
  })) as AttachmentForQueue[]
  if (attachments.length === 0) return 0

  const existing = (await prisma.attachmentExtraction.findMany({
    where: { attachmentId: { in: attachments.map((a) => a.id) } },
    select: { attachmentId: true, status: true },
  })) as Array<{ attachmentId: string; status: string }>
  const statusByAttachment = new Map(existing.map((e) => [e.attachmentId, e.status]))

  const toQueue = attachments.filter((a) => {
    const status = statusByAttachment.get(a.id)
    return status !== 'EXTRACTED' && status !== 'PROCESSING'
  })
  if (toQueue.length === 0) return 0

  // Bounded concurrency avoids saturating the connection pool
  const CHUNK = 16
  for (let i = 0; i < toQueue.length; i += CHUNK) {
    const batch = toQueue.slice(i, i + CHUNK)
    await Promise.all(
      batch.map(async (a) => {
        await prisma.attachmentExtraction.upsert({
          where: { attachmentId: a.id },
          update: { status: 'PENDING', errorCode: null, errorMessage: null, attemptCount: 0 },
          create: { attachmentId: a.id, status: 'PENDING', extractor: 'pending' },
        })
        await enqueueExtraction({
          attachmentId: a.id,
          storageKey: a.storageKey,
          mimeType: a.mimeType,
          fileName: a.fileName,
          fileSize: a.fileSize,
          priority: PRIORITY.user,
        })
        await recordAudit({
          attachmentId: a.id,
          event: 'queued',
          source: 'project-make-ai-ready',
          actorUserId,
          metadata: { projectId },
        })
      }),
    )
  }
  return toQueue.length
}

export async function backfillFleet(args: {
  actorUserId: string
  accountId?: string
  projectId?: string
  mimeType?: string
  dateFrom?: Date
  dateTo?: Date
}): Promise<{ queued: number }> {
  const where: Prisma.AttachmentWhereInput = {
    deletedAt: null,
    ...(args.accountId ? { accountId: args.accountId } : {}),
    ...(args.projectId ? { projectId: args.projectId } : {}),
    ...(args.mimeType ? { mimeType: args.mimeType } : {}),
    ...(args.dateFrom || args.dateTo
      ? {
          createdAt: {
            ...(args.dateFrom ? { gte: args.dateFrom } : {}),
            ...(args.dateTo ? { lte: args.dateTo } : {}),
          },
        }
      : {}),
    // Includes PENDING so backfill heals rows whose enqueue never landed; in-flight jobs dedup via singletonKey
    OR: [
      { extraction: { is: null } },
      { extraction: { status: 'FAILED' } },
      { extraction: { status: 'PENDING' } },
    ],
  }

  const candidates = (await prisma.attachment.findMany({
    where,
    select: { id: true, storageKey: true, mimeType: true, fileName: true, fileSize: true },
  })) as AttachmentForQueue[]
  if (candidates.length === 0) return { queued: 0 }

  const CHUNK = 16
  for (let i = 0; i < candidates.length; i += CHUNK) {
    const batch = candidates.slice(i, i + CHUNK)
    await Promise.all(
      batch.map(async (a) => {
        await prisma.attachmentExtraction.upsert({
          where: { attachmentId: a.id },
          update: { status: 'PENDING', errorCode: null, errorMessage: null, attemptCount: 0 },
          create: { attachmentId: a.id, status: 'PENDING', extractor: 'pending' },
        })
        await enqueueExtraction({
          attachmentId: a.id,
          storageKey: a.storageKey,
          mimeType: a.mimeType,
          fileName: a.fileName,
          fileSize: a.fileSize,
          priority: PRIORITY.background,
        })
        await recordAudit({
          attachmentId: a.id,
          event: 'queued',
          source: 'backfill',
          actorUserId: args.actorUserId,
        })
      }),
    )
  }
  return { queued: candidates.length }
}
