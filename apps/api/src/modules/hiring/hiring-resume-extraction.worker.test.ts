import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '../../shared/lib/prisma'
import { extractorClient } from '../file-intelligence/extractor-client'
import { getBoss } from '../file-intelligence/queue'
import { deleteBundle, getBundleObjectText } from '../file-intelligence/r2-bundle'
import {
  enqueueResumeExtraction,
  handleResumeExtractionJob,
  startResumeExtractionWorker,
} from './hiring-resume-extraction.worker'

vi.mock('../../shared/lib/prisma', () => ({
  prisma: {
    candidateResumeExtraction: {
      findUnique: vi.fn(),
      updateMany: vi.fn(),
    },
  },
}))

vi.mock('../../shared/lib/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}))

vi.mock('../file-intelligence/extractor-client', () => ({
  extractorClient: { extract: vi.fn() },
}))

vi.mock('../file-intelligence/queue', () => ({ getBoss: vi.fn() }))

vi.mock('../file-intelligence/r2-bundle', () => ({
  bundleKey: vi.fn((id: string, path: string) => `extractions/${id}/${path}`),
  deleteBundle: vi.fn(),
  getBundleObjectText: vi.fn(),
}))

const extraction = {
  id: 'extraction-1',
  candidateId: 'candidate-1',
  sourceStorageKey: 'resumes/cv.pdf',
  status: 'PENDING',
  candidate: { resumeStorageKey: 'resumes/cv.pdf' },
}

function job(retryCount = 0, retryLimit = 2) {
  return {
    id: 'job-1',
    name: 'hiring.resume.extract',
    retryCount,
    retryLimit,
    data: {
      extractionId: 'extraction-1',
      candidateId: 'candidate-1',
      sourceStorageKey: 'resumes/cv.pdf',
      mimeType: 'application/pdf',
    },
  }
}

describe('handleResumeExtractionJob', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(prisma.candidateResumeExtraction.findUnique).mockResolvedValue(extraction as never)
    vi.mocked(prisma.candidateResumeExtraction.updateMany).mockResolvedValue({ count: 1 })
    vi.mocked(extractorClient.extract).mockResolvedValue({
      extractor: 'docling',
      extractor_ver: '2.0.0',
      pages: 2,
      duration_sec: null,
      word_count: 500,
      detected_lang: 'en',
      detected_lang_conf: 0.99,
      manifest: { main: 'main.md' },
      bundle_root: 'extractions/candidate-resume-extraction-1/',
    })
    vi.mocked(getBundleObjectText).mockResolvedValue('# Candidate\nExperience')
    vi.mocked(deleteBundle).mockResolvedValue()
  })

  it('publishes only the Markdown artifact for the current CV', async () => {
    await handleResumeExtractionJob(job() as never)

    expect(extractorClient.extract).toHaveBeenCalledWith({
      attachmentId: 'candidate-resume-extraction-1',
      storageKey: 'resumes/cv.pdf',
      mimeType: 'application/pdf',
      jobId: 'pgboss-candidate-resume-extraction-1',
      options: { outputMode: 'markdown-only' },
    })
    expect(prisma.candidateResumeExtraction.updateMany).toHaveBeenLastCalledWith({
      where: {
        id: 'extraction-1',
        sourceStorageKey: 'resumes/cv.pdf',
        status: 'PROCESSING',
      },
      data: expect.objectContaining({
        status: 'EXTRACTED',
        markdownStorageKey: 'extractions/candidate-resume-extraction-1/main.md',
        extractor: 'docling',
        extractorVer: '2.0.0',
      }),
    })
  })

  it('discards output when the CV changes during extraction', async () => {
    vi.mocked(prisma.candidateResumeExtraction.findUnique)
      .mockResolvedValueOnce(extraction as never)
      .mockResolvedValueOnce({
        ...extraction,
        candidate: { resumeStorageKey: 'resumes/replacement.pdf' },
      } as never)

    await handleResumeExtractionJob(job() as never)

    expect(deleteBundle).toHaveBeenCalledWith('candidate-resume-extraction-1')
    expect(prisma.candidateResumeExtraction.updateMany).toHaveBeenCalledTimes(1)
  })

  it('returns the row to pending while pg-boss can retry', async () => {
    vi.mocked(extractorClient.extract).mockRejectedValue(new Error('network timeout'))

    await expect(handleResumeExtractionJob(job(0, 2) as never)).rejects.toThrow('network timeout')

    expect(prisma.candidateResumeExtraction.updateMany).toHaveBeenLastCalledWith({
      where: { id: 'extraction-1', status: 'PROCESSING' },
      data: {
        status: 'PENDING',
        errorCode: 'timeout',
        errorMessage: 'CV extraction failed. Retry the extraction.',
      },
    })
  })

  it('marks the extraction failed on the final attempt', async () => {
    vi.mocked(extractorClient.extract).mockRejectedValue(new Error('encrypted document'))

    await expect(handleResumeExtractionJob(job(2, 2) as never)).rejects.toThrow(
      'encrypted document',
    )

    expect(prisma.candidateResumeExtraction.updateMany).toHaveBeenLastCalledWith({
      where: { id: 'extraction-1', status: 'PROCESSING' },
      data: {
        status: 'FAILED',
        errorCode: 'encrypted',
        errorMessage: 'This CV is password-protected and cannot be extracted.',
      },
    })
  })
})

describe('resume extraction queue', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('deduplicates jobs by candidate and source CV', async () => {
    const send = vi.fn().mockResolvedValue('job-1')
    vi.mocked(getBoss).mockResolvedValue({ send } as never)

    await enqueueResumeExtraction(job().data)

    expect(send).toHaveBeenCalledWith(
      'hiring.resume.extract',
      job().data,
      expect.objectContaining({ singletonKey: 'candidate-1:resumes/cv.pdf' }),
    )
  })

  it('registers a single-item metadata worker', async () => {
    const createQueue = vi.fn().mockResolvedValue(undefined)
    const work = vi.fn().mockResolvedValue(undefined)
    vi.mocked(getBoss).mockResolvedValue({ createQueue, work } as never)

    await startResumeExtractionWorker()

    expect(createQueue).toHaveBeenCalledWith('hiring.resume.extract')
    expect(work).toHaveBeenCalledWith(
      'hiring.resume.extract',
      { batchSize: 1, includeMetadata: true },
      expect.any(Function),
    )
  })
})
