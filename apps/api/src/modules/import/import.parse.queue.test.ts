import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ getBoss: vi.fn() }))
vi.mock('../file-intelligence/queue', () => ({ getBoss: mocks.getBoss }))

import {
  enqueueImportParseJob,
  getImportParseJob,
  registerImportParseWorker,
} from './import.parse.queue'

const jobId = '11111111-1111-4111-8111-111111111111'
const data = { kind: 'parse' as const, platform: 'FIVERR', rawContent: 'raw' }

describe('import parse queue', () => {
  beforeEach(() => vi.clearAllMocks())

  it('creates the queue and enqueues with bounded retries', async () => {
    const createQueue = vi.fn().mockResolvedValue(undefined)
    const send = vi.fn().mockResolvedValue(jobId)
    mocks.getBoss.mockResolvedValue({ createQueue, send })

    await expect(enqueueImportParseJob(data)).resolves.toBe(jobId)
    expect(createQueue).toHaveBeenCalledWith('import.parse')
    expect(send).toHaveBeenCalledWith('import.parse', data, {
      retryLimit: 1,
      retryDelay: 15,
      retryBackoff: true,
      expireInSeconds: 900,
    })
  })

  it('isolates review jobs from older parser workers and serializes scans of the same chat', async () => {
    const createQueue = vi.fn().mockResolvedValue(undefined)
    const send = vi.fn().mockResolvedValue(jobId)
    mocks.getBoss.mockResolvedValue({ createQueue, send })
    const review = {
      kind: 'review' as const,
      conversationId: 'c1',
      requestedById: 'u1',
      before: new Date().toISOString(),
    }
    await expect(enqueueImportParseJob(review)).resolves.toBe(jobId)
    expect(createQueue).toHaveBeenCalledWith('import.commercial-review', {
      name: 'import.commercial-review',
      policy: 'stately',
    })
    expect(send).toHaveBeenCalledWith(
      'import.commercial-review',
      review,
      expect.objectContaining({ singletonKey: 'review:c1', expireInSeconds: 1800 }),
    )
  })

  it('reads archived job metadata for polling', async () => {
    const getJobById = vi.fn().mockResolvedValue({ id: jobId, data })
    mocks.getBoss.mockResolvedValue({ getJobById })

    await expect(getImportParseJob(jobId)).resolves.toEqual({ id: jobId, data })
    expect(getJobById).toHaveBeenCalledWith('import.parse', jobId, { includeArchive: true })
  })

  it('registers a single-job worker whose return value becomes job output', async () => {
    const createQueue = vi.fn().mockResolvedValue(undefined)
    const work = vi.fn().mockResolvedValue(undefined)
    mocks.getBoss.mockResolvedValue({ createQueue, work })
    const handler = vi.fn().mockResolvedValue({ messages: [] })

    await registerImportParseWorker(handler)
    const callback = work.mock.calls[0][2]
    await expect(callback([{ id: jobId, data }])).resolves.toEqual({ messages: [] })
    expect(work).toHaveBeenCalledWith('import.parse', { batchSize: 1 }, expect.any(Function))
  })
})
