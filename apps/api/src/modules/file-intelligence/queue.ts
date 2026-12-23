import PgBoss from 'pg-boss'
import { logger } from '../../shared/lib/logger'

export const QUEUES = {
  document: 'extract.document',
  email: 'extract.email',
  audio: 'extract.audio',
  video: 'extract.video',
  archive: 'extract.archive',
  identity: 'extract.identity',
} as const

export type QueueName = (typeof QUEUES)[keyof typeof QUEUES]

export interface ExtractionJobData {
  attachmentId: string
  storageKey: string
  mimeType: string
  fileName: string
  fileSize: number
  parentAttachmentId?: string
}

let _boss: Promise<PgBoss> | null = null

// pg-boss creates a partition per queue with DDL that locks the shared queue table, so
// concurrent createQueue calls deadlock on an empty database. Run them one at a time.
function serializeQueueCreation(boss: PgBoss): void {
  const create = boss.createQueue.bind(boss)
  let previous: Promise<unknown> = Promise.resolve()
  boss.createQueue = (...args: Parameters<PgBoss['createQueue']>) => {
    const next = previous.then(() => create(...args))
    previous = next.catch(() => {})
    return next
  }
}

// Workers start in parallel, so the pending instance is cached rather than the started one.
export function getBoss(): Promise<PgBoss> {
  _boss ??= startBoss().catch((err) => {
    _boss = null
    throw err
  })
  return _boss
}

async function startBoss(): Promise<PgBoss> {
  const databaseUrl = process.env.DATABASE_URL
  if (!databaseUrl) throw new Error('DATABASE_URL not set')
  const boss = new PgBoss({
    connectionString: databaseUrl,
    schema: 'pgboss',
    retentionDays: 7,
    archiveCompletedAfterSeconds: 3 * 24 * 3600,
    deleteAfterDays: 14,
  })
  boss.on('error', (err) => logger.error({ err }, 'pg-boss error'))
  await boss.start()
  serializeQueueCreation(boss)
  return boss
}

export async function stopBoss(): Promise<void> {
  if (!_boss) return
  const pending = _boss
  _boss = null
  const boss = await pending
  await boss.stop({ graceful: true, timeout: 10_000 })
}

export function queueForMime(mimeType: string): QueueName {
  const m = mimeType.toLowerCase()
  if (
    m === 'application/pdf' ||
    m === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    m === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
    m === 'application/vnd.openxmlformats-officedocument.presentationml.presentation' ||
    m === 'text/html' ||
    m === 'text/markdown'
  ) {
    return QUEUES.document
  }
  if (
    m === 'application/msword' ||
    m === 'application/vnd.ms-excel' ||
    m === 'application/vnd.ms-powerpoint' ||
    m === 'application/rtf' ||
    m === 'message/rfc822' ||
    m === 'application/vnd.ms-outlook' ||
    m === 'application/epub+zip' ||
    m.startsWith('application/vnd.oasis.opendocument.')
  ) {
    return QUEUES.email
  }
  if (m.startsWith('audio/')) return QUEUES.audio
  if (m.startsWith('video/')) return QUEUES.video
  if (m === 'application/zip' || m === 'application/gzip' || m === 'application/x-tar') {
    return QUEUES.archive
  }
  return QUEUES.identity
}

export const QUEUE_CONCURRENCY: Record<QueueName, number> = {
  [QUEUES.document]: 1,
  [QUEUES.email]: 2,
  [QUEUES.audio]: 1,
  [QUEUES.video]: 1,
  [QUEUES.archive]: 1,
  [QUEUES.identity]: 2,
}

export const PRIORITY = {
  user: 10,
  uploadFresh: 5,
  background: 1,
} as const
