import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  parseImport: vi.fn(),
  reparseConversation: vi.fn(),
  registerWorker: vi.fn(),
  reviewConversation: vi.fn(),
}))

vi.mock('../../shared/lib/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}))
vi.mock('../../shared/lib/anthropic', () => ({ isAnthropicConfigured: () => true }))
vi.mock('./import.parser-service', () => ({
  parseImport: mocks.parseImport,
  reparseConversation: mocks.reparseConversation,
}))
vi.mock('./import.bulk-review-service', () => ({ reviewConversation: mocks.reviewConversation }))
vi.mock('./import.parse.queue', () => ({ registerImportParseWorker: mocks.registerWorker }))

import { handleImportParseJob, startImportParseWorker } from './import.parse.worker'

describe('import parse worker', () => {
  beforeEach(() => vi.clearAllMocks())

  it('runs the parser for a parse job', async () => {
    mocks.parseImport.mockResolvedValue({ messages: [{ senderName: 'a' }] })
    const job = {
      id: 'job-1',
      data: {
        kind: 'parse',
        platform: 'FIVERR',
        rawContent: 'raw',
        conversationId: 'c1',
      },
    }

    await expect(handleImportParseJob(job as never)).resolves.toEqual({
      messages: [{ senderName: 'a' }],
    })
    expect(mocks.parseImport).toHaveBeenCalledWith({
      platform: 'FIVERR',
      rawContent: 'raw',
      conversationId: 'c1',
      accountId: undefined,
    })
  })

  it('runs reparse and returns its summary', async () => {
    mocks.reparseConversation.mockResolvedValue({ conversationId: 'c1', messagesUpdated: 2 })
    const job = { id: 'job-2', data: { kind: 'reparse', conversationId: 'c1' } }

    await expect(handleImportParseJob(job as never)).resolves.toEqual({
      conversationId: 'c1',
      messagesUpdated: 2,
    })
  })

  it('throws when a reparse has no batch to work from', async () => {
    mocks.reparseConversation.mockResolvedValue({ error: 'NO_BATCH' })
    const job = { id: 'job-3', data: { kind: 'reparse', conversationId: 'c1' } }

    await expect(handleImportParseJob(job as never)).rejects.toThrow('Reparse failed: NO_BATCH')
  })

  it('throws when the conversation is missing', async () => {
    mocks.reparseConversation.mockResolvedValue(null)
    const job = { id: 'job-4', data: { kind: 'reparse', conversationId: 'c1' } }

    await expect(handleImportParseJob(job as never)).rejects.toThrow('Reparse failed: NOT_FOUND')
  })

  it('scans existing chat text without reparsing or rewriting the conversation', async () => {
    const data = {
      kind: 'review',
      conversationId: 'c1',
      requestedById: 'u1',
      before: '2026-10-22T00:00:00.000Z',
    }
    mocks.reviewConversation.mockResolvedValue({ suggested: 2, failed: 0, skipped: 1 })
    await expect(handleImportParseJob({ id: 'review-job', data } as never)).resolves.toEqual({
      suggested: 2,
      failed: 0,
      skipped: 1,
    })
    expect(mocks.reviewConversation).toHaveBeenCalledWith(data)
    expect(mocks.parseImport).not.toHaveBeenCalled()
    expect(mocks.reparseConversation).not.toHaveBeenCalled()
  })

  it('registers the worker', async () => {
    mocks.registerWorker.mockResolvedValue(undefined)
    await startImportParseWorker()
    expect(mocks.registerWorker).toHaveBeenCalledWith(expect.any(Function))
  })
})
