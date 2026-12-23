import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  extractionFindUnique: vi.fn(),
  getBundleObjectText: vi.fn(),
  runStructuredTask: vi.fn(),
  registerWorker: vi.fn(),
}))

vi.mock('../../shared/lib/prisma', () => ({
  prisma: {
    candidateResumeExtraction: { findUnique: mocks.extractionFindUnique },
  },
}))
vi.mock('../../shared/lib/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}))
vi.mock('../file-intelligence/r2-bundle', () => ({
  getBundleObjectText: mocks.getBundleObjectText,
}))
vi.mock('../../shared/lib/anthropic-structured', () => ({
  runStructuredJson: mocks.runStructuredTask,
}))
vi.mock('../../shared/lib/anthropic', () => ({
  PARSE_MODEL: 'claude-haiku-5-5',
  isAnthropicConfigured: () => true,
}))
vi.mock('./hiring-resume-fill.queue', () => ({
  registerResumeFillWorker: mocks.registerWorker,
}))

import { handleResumeFillJob, startResumeFillWorker } from './hiring-resume-fill.worker'

const data = {
  candidateId: 'candidate-1',
  extractionId: 'extraction-1',
  sourceStorageKey: 'resumes/cv.pdf',
  requestedById: 'user-1',
}
const job = { id: 'job-1', name: 'hiring.resume.fill', data }

describe('resume fill worker', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.extractionFindUnique.mockResolvedValue({
      id: 'extraction-1',
      candidateId: 'candidate-1',
      sourceStorageKey: 'resumes/cv.pdf',
      status: 'EXTRACTED',
      markdownStorageKey: 'extractions/candidate-resume-extraction-1/main.md',
      candidate: { resumeStorageKey: 'resumes/cv.pdf' },
    })
    mocks.getBundleObjectText.mockResolvedValue('# Ada\0\nEngineer')
    mocks.runStructuredTask.mockResolvedValue(
      JSON.stringify({
        name: 'Ada Lovelace',
        email: null,
        phone: null,
        city: 'London',
        institute: null,
        educationLevel: null,
        graduationYear: null,
        currentPosition: 'Engineer',
        currentCompany: null,
        experienceYears: 5,
      }),
    )
  })

  it('extracts validated non-null fields from the current Markdown', async () => {
    await expect(handleResumeFillJob(job as never)).resolves.toEqual({
      name: 'Ada Lovelace',
      city: 'London',
      currentPosition: 'Engineer',
      experienceYears: 5,
    })
    expect(mocks.getBundleObjectText).toHaveBeenCalledWith(
      'candidate-resume-extraction-1',
      'main.md',
      1024 * 1024,
    )
    const prompt = (mocks.runStructuredTask.mock.calls[0][0] as { prompt: string }).prompt
    expect(prompt).toContain('--- BEGIN UNTRUSTED RESUME ---')
    expect(prompt).toContain('# Ada\nEngineer')
    expect(prompt).not.toContain('\0')
  })

  it('rejects stale resume jobs before invoking the model', async () => {
    mocks.extractionFindUnique.mockResolvedValue({
      id: 'extraction-1',
      candidateId: 'candidate-1',
      sourceStorageKey: 'resumes/new.pdf',
      status: 'EXTRACTED',
      markdownStorageKey: 'extractions/candidate-resume-extraction-1/main.md',
      candidate: { resumeStorageKey: 'resumes/new.pdf' },
    })
    await expect(handleResumeFillJob(job as never)).rejects.toThrow('stale')
    expect(mocks.runStructuredTask).not.toHaveBeenCalled()
  })

  it.each([['```json\n{}\n```'], ['Result: {}'], ['{"name":"Ada","score":99}']])(
    'rejects non-contract output: %s',
    async (output) => {
      mocks.runStructuredTask.mockResolvedValue(output)
      await expect(handleResumeFillJob(job as never)).rejects.toThrow()
    },
  )

  it('registers with the WORKER queue', async () => {
    mocks.registerWorker.mockResolvedValue(undefined)
    await startResumeFillWorker()
    expect(mocks.registerWorker).toHaveBeenCalledWith(expect.any(Function))
  })
})
