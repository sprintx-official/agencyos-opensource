import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ getBoss: vi.fn() }))
vi.mock('../file-intelligence/queue', () => ({ getBoss: mocks.getBoss }))

import {
  enqueueResumeFillJob,
  getResumeFillJob,
  registerResumeFillWorker,
} from './hiring-resume-fill.queue'

const jobId = '22222222-2222-4222-8222-222222222222'
const data = {
  candidateId: 'candidate-1',
  extractionId: 'extraction-1',
  sourceStorageKey: 'resumes/cv.pdf',
  requestedById: 'user-1',
}

describe('resume fill queue', () => {
  beforeEach(() => vi.clearAllMocks())

  it('uses the request UUID as the idempotent queue ID', async () => {
    const send = vi.fn().mockResolvedValue(jobId)
    mocks.getBoss.mockResolvedValue({ send })
    await expect(enqueueResumeFillJob(data, jobId)).resolves.toBe(jobId)
    expect(send).toHaveBeenCalledWith('hiring.resume.fill', data, {
      id: jobId,
      retryLimit: 1,
      retryDelay: 15,
      retryBackoff: true,
      expireInSeconds: 600,
    })
  })

  it('returns a matching existing job for a duplicate request UUID', async () => {
    const send = vi.fn().mockResolvedValue(null)
    const getJobById = vi.fn().mockResolvedValue({ id: jobId, data })
    mocks.getBoss.mockResolvedValue({ send, getJobById })
    await expect(enqueueResumeFillJob(data, jobId)).resolves.toBe(jobId)
    expect(getJobById).toHaveBeenCalledWith('hiring.resume.fill', jobId, {
      includeArchive: true,
    })
  })

  it('rejects request UUID collisions with different payloads', async () => {
    mocks.getBoss.mockResolvedValue({
      send: vi.fn().mockResolvedValue(null),
      getJobById: vi.fn().mockResolvedValue({
        id: jobId,
        data: { ...data, candidateId: 'candidate-2' },
      }),
    })
    await expect(enqueueResumeFillJob(data, jobId)).rejects.toThrow('request ID collision')
  })

  it('reads archived job metadata for polling', async () => {
    const getJobById = vi.fn().mockResolvedValue({ id: jobId, data })
    mocks.getBoss.mockResolvedValue({ getJobById })
    await expect(getResumeFillJob(jobId)).resolves.toEqual({ id: jobId, data })
    expect(getJobById).toHaveBeenCalledWith('hiring.resume.fill', jobId, {
      includeArchive: true,
    })
  })

  it('registers a single-job worker whose return value becomes job output', async () => {
    const createQueue = vi.fn().mockResolvedValue(undefined)
    const work = vi.fn().mockResolvedValue(undefined)
    mocks.getBoss.mockResolvedValue({ createQueue, work })
    const handler = vi.fn().mockResolvedValue({ name: 'Ada' })
    await registerResumeFillWorker(handler)
    const callback = work.mock.calls[0][2]
    await expect(callback([{ id: jobId, data }])).resolves.toEqual({ name: 'Ada' })
    expect(createQueue).toHaveBeenCalledWith('hiring.resume.fill')
    expect(work).toHaveBeenCalledWith('hiring.resume.fill', { batchSize: 1 }, expect.any(Function))
  })
})
