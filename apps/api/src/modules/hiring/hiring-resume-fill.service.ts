import type { CandidateResumeFillJobDTO } from '@agencyos/types'
import { candidateResumeFillSchema } from '@agencyos/validation'
import { prisma } from '../../shared/lib/prisma'
import { isAnthropicConfigured } from '../../shared/lib/anthropic'
import { logger } from '../../shared/lib/logger'
import { ChecklistError } from '../_shared/checklist'
import { enqueueResumeFillJob, getResumeFillJob } from './hiring-resume-fill.queue'

const FORM_FILL_FAILED = 'Could not prepare the form from this CV. Please try again.'
const AI_UNAVAILABLE = 'AI form fill is not configured.'
const completedOutputSchema = candidateResumeFillSchema.partial()

export class ResumeFillUnavailableError extends Error {}

export async function enqueueCandidateResumeFill(
  candidateId: string,
  requestedById: string,
  requestId: string,
): Promise<CandidateResumeFillJobDTO> {
  if (!isAnthropicConfigured()) throw new ResumeFillUnavailableError(AI_UNAVAILABLE)

  const extraction = await prisma.candidateResumeExtraction.findUnique({
    where: { candidateId },
    select: {
      id: true,
      status: true,
      sourceStorageKey: true,
      markdownStorageKey: true,
    },
  })
  if (extraction?.status !== 'EXTRACTED' || !extraction.markdownStorageKey) {
    throw new ChecklistError('CONFLICT', 'Extract the CV before filling candidate data')
  }

  const jobId = await enqueueResumeFillJob(
    {
      candidateId,
      extractionId: extraction.id,
      sourceStorageKey: extraction.sourceStorageKey,
      requestedById,
    },
    requestId,
  )
  return { jobId, status: 'PENDING' }
}

export async function getCandidateResumeFill(
  candidateId: string,
  jobId: string,
): Promise<CandidateResumeFillJobDTO> {
  const job = await getResumeFillJob(jobId)
  if (!job || job.data.candidateId !== candidateId) {
    throw new ChecklistError('NOT_FOUND', 'Form fill job not found')
  }

  if (job.state === 'created' || job.state === 'retry') return { jobId, status: 'PENDING' }
  if (job.state === 'active') return { jobId, status: 'PROCESSING' }
  if (job.state === 'completed') {
    const output = completedOutputSchema.safeParse(job.output)
    if (output.success) {
      const fill = Object.fromEntries(
        Object.entries(output.data).filter(([, value]) => value !== null),
      )
      return { jobId, status: 'COMPLETED', fill }
    }
    logger.warn({ jobId, candidateId, issues: output.error.issues }, 'invalid resume fill output')
    return failed(jobId, FORM_FILL_FAILED)
  }

  const message = isAnthropicConfigured() ? FORM_FILL_FAILED : AI_UNAVAILABLE
  return failed(jobId, message)
}

function failed(jobId: string, errorMessage: string): CandidateResumeFillJobDTO {
  return { jobId, status: 'FAILED', errorMessage }
}
