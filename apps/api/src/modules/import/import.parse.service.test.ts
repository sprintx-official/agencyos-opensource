import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  configured: vi.fn(),
  enqueue: vi.fn(),
  getJob: vi.fn(),
}))

vi.mock('../../shared/lib/anthropic', () => ({ isAnthropicConfigured: mocks.configured }))
vi.mock('./import.parse.queue', () => ({
  enqueueImportParseJob: mocks.enqueue,
  getImportParseJob: mocks.getJob,
}))

import {
  enqueueImportParse,
  getImportJobStatus,
  ImportParseUnavailableError,
} from './import.parse.service'

describe('import parse service', () => {
  beforeEach(() => vi.clearAllMocks())

  it('rejects enqueue when the worker is not configured for Anthropic', async () => {
    mocks.configured.mockReturnValue(false)

    await expect(
      enqueueImportParse({ kind: 'reparse', conversationId: 'c1' }),
    ).rejects.toBeInstanceOf(ImportParseUnavailableError)
    expect(mocks.enqueue).not.toHaveBeenCalled()
  })

  it('enqueues when Anthropic is configured', async () => {
    mocks.configured.mockReturnValue(true)
    mocks.enqueue.mockResolvedValue('job-1')

    await expect(
      enqueueImportParse({ kind: 'parse', platform: 'FIVERR', rawContent: 'r' }),
    ).resolves.toEqual({ jobId: 'job-1', status: 'PENDING' })
  })

  it('reports a duplicate scan without pretending it is a parser failure', async () => {
    mocks.configured.mockReturnValue(true)
    mocks.enqueue.mockResolvedValue(null)
    await expect(
      enqueueImportParse({
        kind: 'review',
        conversationId: 'c1',
        requestedById: 'u1',
        before: new Date().toISOString(),
      }),
    ).rejects.toThrow('A scan was recently queued for this chat. Try again shortly.')
  })

  it.each([
    ['created', { jobId: 'j', status: 'PENDING' }],
    ['retry', { jobId: 'j', status: 'PENDING' }],
    ['active', { jobId: 'j', status: 'PROCESSING' }],
  ])('maps a %s job', async (state, expected) => {
    mocks.getJob.mockResolvedValue({ state, data: {} })
    await expect(getImportJobStatus('j')).resolves.toEqual(expected)
  })

  it('returns the completed output', async () => {
    mocks.getJob.mockResolvedValue({ state: 'completed', output: { messages: [] } })
    await expect(getImportJobStatus('j')).resolves.toEqual({
      jobId: 'j',
      status: 'COMPLETED',
      result: { messages: [] },
    })
  })

  it('reports FAILED with the unavailable message when Anthropic is not configured', async () => {
    mocks.getJob.mockResolvedValue({ state: 'failed' })
    mocks.configured.mockReturnValue(false)
    await expect(getImportJobStatus('j')).resolves.toEqual({
      jobId: 'j',
      status: 'FAILED',
      errorMessage: 'AI parsing is not configured.',
    })
  })

  it('returns null for a missing job', async () => {
    mocks.getJob.mockResolvedValue(null)
    await expect(getImportJobStatus('j')).resolves.toBeNull()
  })
})
