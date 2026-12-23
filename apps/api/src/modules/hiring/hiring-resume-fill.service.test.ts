import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  configured: vi.fn(),
  extractionFindUnique: vi.fn(),
  enqueueJob: vi.fn(),
  getJob: vi.fn(),
}))

vi.mock('../../shared/lib/prisma', () => ({
  prisma: {
    candidateResumeExtraction: { findUnique: mocks.extractionFindUnique },
  },
}))
vi.mock('../../shared/lib/anthropic', () => ({ isAnthropicConfigured: mocks.configured }))
vi.mock('./hiring-resume-fill.queue', () => ({
  enqueueResumeFillJob: mocks.enqueueJob,
  getResumeFillJob: mocks.getJob,
}))

import {
  enqueueCandidateResumeFill,
  getCandidateResumeFill,
  ResumeFillUnavailableError,
} from './hiring-resume-fill.service'

const jobId = '22222222-2222-4222-8222-222222222222'
const jobData = {
  candidateId: 'candidate-1',
  extractionId: 'extraction-1',
  sourceStorageKey: 'resumes/cv.pdf',
  requestedById: 'user-1',
}

describe('candidate resume fill service', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.configured.mockReturnValue(true)
    mocks.extractionFindUnique.mockResolvedValue({
      id: 'extraction-1',
      status: 'EXTRACTED',
      sourceStorageKey: 'resumes/cv.pdf',
      markdownStorageKey: 'extractions/candidate-resume-extraction-1/main.md',
    })
    mocks.enqueueJob.mockResolvedValue(jobId)
  })

  it('queues the current extraction with the request UUID', async () => {
    await expect(enqueueCandidateResumeFill('candidate-1', 'user-1', jobId)).resolves.toEqual({
      jobId,
      status: 'PENDING',
    })
    expect(mocks.enqueueJob).toHaveBeenCalledWith(jobData, jobId)
  })

  it('rejects enqueue when Anthropic is not configured', async () => {
    mocks.configured.mockReturnValue(false)
    await expect(enqueueCandidateResumeFill('candidate-1', 'user-1', jobId)).rejects.toBeInstanceOf(
      ResumeFillUnavailableError,
    )
    expect(mocks.enqueueJob).not.toHaveBeenCalled()
  })

  it('requires completed Markdown extraction', async () => {
    mocks.extractionFindUnique.mockResolvedValue({
      id: 'extraction-1',
      status: 'PROCESSING',
      sourceStorageKey: 'resumes/cv.pdf',
      markdownStorageKey: null,
    })
    await expect(enqueueCandidateResumeFill('candidate-1', 'user-1', jobId)).rejects.toMatchObject({
      code: 'CONFLICT',
    })
  })

  it.each([
    ['created', 'PENDING'],
    ['retry', 'PENDING'],
    ['active', 'PROCESSING'],
  ])('maps %s queue jobs to %s', async (state, status) => {
    mocks.getJob.mockResolvedValue({ id: jobId, state, data: jobData, output: null })
    await expect(getCandidateResumeFill('candidate-1', jobId)).resolves.toEqual({
      jobId,
      status,
    })
  })

  it('returns only validated completed output', async () => {
    mocks.getJob.mockResolvedValue({
      id: jobId,
      state: 'completed',
      data: jobData,
      output: { name: 'Ada', experienceYears: 5 },
    })
    await expect(getCandidateResumeFill('candidate-1', jobId)).resolves.toEqual({
      jobId,
      status: 'COMPLETED',
      fill: { name: 'Ada', experienceYears: 5 },
    })
  })

  it('does not expose malformed or cross-candidate jobs', async () => {
    mocks.getJob.mockResolvedValueOnce({
      id: jobId,
      state: 'completed',
      data: jobData,
      output: { name: 'Ada', score: 99 },
    })
    await expect(getCandidateResumeFill('candidate-1', jobId)).resolves.toEqual({
      jobId,
      status: 'FAILED',
      errorMessage: 'Could not prepare the form from this CV. Please try again.',
    })

    mocks.getJob.mockResolvedValueOnce({
      id: jobId,
      state: 'active',
      data: { ...jobData, candidateId: 'candidate-2' },
    })
    await expect(getCandidateResumeFill('candidate-1', jobId)).rejects.toMatchObject({
      code: 'NOT_FOUND',
    })
  })

  it('returns the unavailable message when Anthropic is not configured', async () => {
    mocks.getJob.mockResolvedValue({ id: jobId, state: 'failed', data: jobData, output: null })
    mocks.configured.mockReturnValue(false)
    await expect(getCandidateResumeFill('candidate-1', jobId)).resolves.toEqual({
      jobId,
      status: 'FAILED',
      errorMessage: 'AI form fill is not configured.',
    })
  })
})
