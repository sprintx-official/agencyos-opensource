import type PgBoss from 'pg-boss'
import { getBoss } from '../file-intelligence/queue'

const IMPORT_PARSE_QUEUE = 'import.parse'
const IMPORT_REVIEW_QUEUE = 'import.commercial-review'

export type ImportParseJobData =
  | {
      kind: 'parse'
      platform: string
      rawContent: string
      conversationId?: string
      accountId?: string
    }
  | { kind: 'reparse'; conversationId: string }
  | { kind: 'review'; conversationId: string; requestedById: string; before: string }

export async function enqueueImportParseJob(data: ImportParseJobData): Promise<string | null> {
  const boss = await getBoss()
  const queue = data.kind === 'review' ? IMPORT_REVIEW_QUEUE : IMPORT_PARSE_QUEUE
  if (data.kind === 'review') await boss.createQueue(queue, { name: queue, policy: 'stately' })
  else await boss.createQueue(queue)
  return boss.send(queue, data, {
    retryLimit: 1,
    retryDelay: 15,
    retryBackoff: true,
    expireInSeconds: data.kind === 'review' ? 1800 : 900,
    ...(data.kind === 'review' && {
      singletonKey: `review:${data.conversationId}`,
      singletonSeconds: 60,
    }),
  })
}

export async function getImportParseJob(jobId: string) {
  const boss = await getBoss()
  return boss.getJobById<ImportParseJobData>(IMPORT_PARSE_QUEUE, jobId, {
    includeArchive: true,
  })
}

export async function getImportReviewJob(jobId: string) {
  const boss = await getBoss()
  return boss.getJobById<ImportParseJobData>(IMPORT_REVIEW_QUEUE, jobId, { includeArchive: true })
}

export async function registerImportParseWorker(
  handler: (job: PgBoss.Job<ImportParseJobData>) => Promise<unknown>,
): Promise<void> {
  const boss = await getBoss()
  await boss.createQueue(IMPORT_PARSE_QUEUE)
  await boss.work<ImportParseJobData>(IMPORT_PARSE_QUEUE, { batchSize: 1 }, async ([job]) => {
    if (!job) return undefined
    return handler(job)
  })
  await boss.createQueue(IMPORT_REVIEW_QUEUE, { name: IMPORT_REVIEW_QUEUE, policy: 'stately' })
  await boss.work<ImportParseJobData>(IMPORT_REVIEW_QUEUE, { batchSize: 1 }, async ([job]) => {
    if (!job) return undefined
    return handler(job)
  })
}
