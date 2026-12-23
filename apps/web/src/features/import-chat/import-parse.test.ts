import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ post: vi.fn(), get: vi.fn() }))
vi.mock('@/shared/lib/api', () => ({ api: { post: mocks.post, get: mocks.get } }))

import { parseImport, reparseImportConversation } from './import-parse'

describe('import parse client', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns the synchronous result for WhatsApp (200)', async () => {
    mocks.post.mockResolvedValue({ status: 200, data: { data: { messages: [] } } })

    await expect(parseImport({ platform: 'WHATSAPP', rawContent: 'x' })).resolves.toEqual({
      messages: [],
    })
    expect(mocks.get).not.toHaveBeenCalled()
  })

  it('polls until the async parse job completes', async () => {
    mocks.post.mockResolvedValue({ status: 202, data: { data: { jobId: 'job-1' } } })
    mocks.get
      .mockResolvedValueOnce({ data: { data: { jobId: 'job-1', status: 'PROCESSING' } } })
      .mockResolvedValueOnce({
        data: {
          data: {
            jobId: 'job-1',
            status: 'COMPLETED',
            result: { messages: [{ senderName: 'a' }] },
          },
        },
      })

    await expect(parseImport({ platform: 'FIVERR', rawContent: 'x' })).resolves.toEqual({
      messages: [{ senderName: 'a' }],
    })
    expect(mocks.get).toHaveBeenCalledTimes(2)
  })

  it('throws the server message when the job fails', async () => {
    mocks.post.mockResolvedValue({ status: 202, data: { data: { jobId: 'job-1' } } })
    mocks.get.mockResolvedValue({
      data: { data: { jobId: 'job-1', status: 'FAILED', errorMessage: 'Fill failed' } },
    })

    await expect(parseImport({ platform: 'FIVERR', rawContent: 'x' })).rejects.toThrow(
      'Fill failed',
    )
  })

  it('reparses asynchronously for LLM platforms', async () => {
    mocks.post.mockResolvedValue({ status: 202, data: { data: { jobId: 'job-9' } } })
    mocks.get.mockResolvedValue({
      data: { data: { jobId: 'job-9', status: 'COMPLETED', result: { messagesUpdated: 3 } } },
    })

    await expect(reparseImportConversation('c1')).resolves.toEqual({ messagesUpdated: 3 })
  })

  it('returns the synchronous reparse result for WhatsApp (200)', async () => {
    mocks.post.mockResolvedValue({ status: 200, data: { data: { messagesUpdated: 0 } } })
    await expect(reparseImportConversation('c1')).resolves.toEqual({ messagesUpdated: 0 })
    expect(mocks.get).not.toHaveBeenCalled()
  })
})
