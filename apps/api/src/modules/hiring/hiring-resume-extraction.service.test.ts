import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '../../shared/lib/prisma'
import { enqueueResumeExtraction } from './hiring-resume-extraction.worker'
import { getResumeExtraction, startResumeExtraction } from './hiring-resume-extraction.service'

vi.mock('../../shared/lib/prisma', () => ({
  prisma: {
    candidate: { findUnique: vi.fn() },
    candidateResumeExtraction: { create: vi.fn(), update: vi.fn() },
  },
}))

vi.mock('./hiring-resume-extraction.worker', () => ({ enqueueResumeExtraction: vi.fn() }))

const pending = {
  id: 'extraction-1',
  candidateId: 'candidate-1',
  sourceStorageKey: 'resumes/cv.pdf',
  status: 'PENDING',
  errorMessage: null,
  extractedAt: null,
}

describe('startResumeExtraction', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(prisma.candidate.findUnique).mockResolvedValue({
      id: 'candidate-1',
      resumeStorageKey: 'resumes/cv.pdf',
      resumeMimeType: 'application/pdf',
      resumeFileName: 'cv.pdf',
      resumeExtraction: null,
    } as never)
    vi.mocked(prisma.candidateResumeExtraction.create).mockResolvedValue(pending as never)
    vi.mocked(enqueueResumeExtraction).mockResolvedValue()
  })

  it('rejects candidates without a CV', async () => {
    vi.mocked(prisma.candidate.findUnique).mockResolvedValue({
      id: 'candidate-1',
      resumeStorageKey: null,
      resumeMimeType: null,
      resumeFileName: null,
      resumeExtraction: null,
    } as never)

    await expect(startResumeExtraction('candidate-1')).rejects.toMatchObject({
      code: 'VALIDATION',
      message: 'Upload a CV before filling candidate data',
    })
    expect(enqueueResumeExtraction).not.toHaveBeenCalled()
  })

  it('creates and enqueues an extraction for the current CV', async () => {
    const result = await startResumeExtraction('candidate-1')

    expect(enqueueResumeExtraction).toHaveBeenCalledWith({
      extractionId: 'extraction-1',
      candidateId: 'candidate-1',
      sourceStorageKey: 'resumes/cv.pdf',
      mimeType: 'application/pdf',
    })
    expect(result).toEqual({ status: 'PENDING', errorMessage: null, extractedAt: null })
  })

  it('marks the extraction retryable when queueing fails', async () => {
    vi.mocked(enqueueResumeExtraction).mockRejectedValue(new Error('queue unavailable'))
    vi.mocked(prisma.candidateResumeExtraction.update).mockResolvedValue(pending as never)

    await expect(startResumeExtraction('candidate-1')).rejects.toThrow('queue unavailable')

    expect(prisma.candidateResumeExtraction.update).toHaveBeenCalledWith({
      where: { id: 'extraction-1' },
      data: {
        status: 'FAILED',
        errorCode: 'queue_unavailable',
        errorMessage: 'CV extraction could not be queued. Retry the extraction.',
      },
    })
  })

  it('infers the MIME type for a CV uploaded before metadata was recorded', async () => {
    vi.mocked(prisma.candidate.findUnique).mockResolvedValue({
      id: 'candidate-1',
      resumeStorageKey: 'resumes/cv.docx',
      resumeMimeType: null,
      resumeFileName: 'cv.docx',
      resumeExtraction: null,
    } as never)

    await startResumeExtraction('candidate-1')

    expect(enqueueResumeExtraction).toHaveBeenCalledWith(
      expect.objectContaining({
        sourceStorageKey: 'resumes/cv.docx',
        mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      }),
    )
  })

  it('reuses a completed extraction without another job', async () => {
    vi.mocked(prisma.candidate.findUnique).mockResolvedValue({
      id: 'candidate-1',
      resumeStorageKey: 'resumes/cv.pdf',
      resumeMimeType: 'application/pdf',
      resumeFileName: 'cv.pdf',
      resumeExtraction: {
        ...pending,
        status: 'EXTRACTED',
        extractedAt: new Date('2026-08-28T10:00:00.000Z'),
      },
    } as never)

    const result = await startResumeExtraction('candidate-1')

    expect(result).toEqual({
      status: 'EXTRACTED',
      errorMessage: null,
      extractedAt: '2026-08-28T10:00:00.000Z',
    })
    expect(enqueueResumeExtraction).not.toHaveBeenCalled()
  })

  it('resets and re-enqueues a failed extraction', async () => {
    vi.mocked(prisma.candidate.findUnique).mockResolvedValue({
      id: 'candidate-1',
      resumeStorageKey: 'resumes/cv.pdf',
      resumeMimeType: 'application/pdf',
      resumeFileName: 'cv.pdf',
      resumeExtraction: { ...pending, status: 'FAILED', errorMessage: 'Failed' },
    } as never)
    vi.mocked(prisma.candidateResumeExtraction.update).mockResolvedValue(pending as never)

    const result = await startResumeExtraction('candidate-1')

    expect(prisma.candidateResumeExtraction.update).toHaveBeenCalledWith({
      where: { id: 'extraction-1' },
      data: expect.objectContaining({
        status: 'PENDING',
        errorCode: null,
        errorMessage: null,
      }),
    })
    expect(enqueueResumeExtraction).toHaveBeenCalledOnce()
    expect(result.status).toBe('PENDING')
  })
})

describe('getResumeExtraction', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns not started when the candidate has no extraction', async () => {
    vi.mocked(prisma.candidate.findUnique).mockResolvedValue({
      id: 'candidate-1',
      resumeExtraction: null,
    } as never)

    await expect(getResumeExtraction('candidate-1')).resolves.toEqual({
      status: 'NOT_STARTED',
      errorMessage: null,
      extractedAt: null,
    })
  })

  it('rejects an unknown candidate', async () => {
    vi.mocked(prisma.candidate.findUnique).mockResolvedValue(null)

    await expect(getResumeExtraction('missing')).rejects.toMatchObject({ code: 'NOT_FOUND' })
  })
})
