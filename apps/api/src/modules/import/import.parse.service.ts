import type { ImportJobStatusDTO } from '@agencyos/types'
import { isAnthropicConfigured } from '../../shared/lib/anthropic'
import {
  enqueueImportParseJob,
  getImportParseJob,
  type ImportParseJobData,
} from './import.parse.queue'

const AI_UNAVAILABLE = 'AI parsing is not configured.'
const PARSE_FAILED = 'Could not parse the chat. Please try again.'

export class ImportParseUnavailableError extends Error {}
export class ImportReviewAlreadyQueuedError extends Error {}

export async function enqueueImportParse(
  data: ImportParseJobData,
): Promise<{ jobId: string; status: 'PENDING' }> {
  if (!isAnthropicConfigured()) throw new ImportParseUnavailableError(AI_UNAVAILABLE)

  const jobId = await enqueueImportParseJob(data)
  if (!jobId && data.kind === 'review') {
    throw new ImportReviewAlreadyQueuedError(
      'A scan was recently queued for this chat. Try again shortly.',
    )
  }
  if (!jobId) throw new Error('Failed to queue import parse')
  return { jobId, status: 'PENDING' }
}

export async function getImportJobStatus(jobId: string): Promise<ImportJobStatusDTO | null> {
  const job = await getImportParseJob(jobId)
  if (!job) return null

  if (job.state === 'created' || job.state === 'retry') return { jobId, status: 'PENDING' }
  if (job.state === 'active') return { jobId, status: 'PROCESSING' }
  if (job.state === 'completed') return { jobId, status: 'COMPLETED', result: job.output }

  const message = isAnthropicConfigured() ? PARSE_FAILED : AI_UNAVAILABLE
  return { jobId, status: 'FAILED', errorMessage: message }
}
