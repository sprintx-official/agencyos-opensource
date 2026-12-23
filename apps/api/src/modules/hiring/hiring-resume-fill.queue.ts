import type PgBoss from 'pg-boss'
import type { CandidateResumeFillDTO } from '@agencyos/types'
import { getBoss } from '../file-intelligence/queue'

const RESUME_FILL_QUEUE = 'hiring.resume.fill'

export interface ResumeFillJobData {
  candidateId: string
  extractionId: string
  sourceStorageKey: string
  requestedById: string
}

export async function enqueueResumeFillJob(
  data: ResumeFillJobData,
  requestId: string,
): Promise<string> {
  const boss = await getBoss()
  const id = await boss.send(RESUME_FILL_QUEUE, data, {
    id: requestId,
    retryLimit: 1,
    retryDelay: 15,
    retryBackoff: true,
    expireInSeconds: 600,
  })
  if (id) return id

  const existing = await boss.getJobById<ResumeFillJobData>(RESUME_FILL_QUEUE, requestId, {
    includeArchive: true,
  })
  if (existing && sameJobData(existing.data, data)) return requestId
  throw new Error('Resume fill request ID collision')
}

export async function getResumeFillJob(jobId: string) {
  const boss = await getBoss()
  return boss.getJobById<ResumeFillJobData>(RESUME_FILL_QUEUE, jobId, {
    includeArchive: true,
  })
}

export async function registerResumeFillWorker(
  handler: (job: PgBoss.Job<ResumeFillJobData>) => Promise<CandidateResumeFillDTO>,
): Promise<void> {
  const boss = await getBoss()
  await boss.createQueue(RESUME_FILL_QUEUE)
  await boss.work<ResumeFillJobData>(RESUME_FILL_QUEUE, { batchSize: 1 }, async ([job]) => {
    if (!job) return undefined
    return handler(job)
  })
}

function sameJobData(left: ResumeFillJobData, right: ResumeFillJobData): boolean {
  return (
    left.candidateId === right.candidateId &&
    left.extractionId === right.extractionId &&
    left.sourceStorageKey === right.sourceStorageKey &&
    left.requestedById === right.requestedById
  )
}
