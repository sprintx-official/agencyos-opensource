import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { BulkCareersEmailImportItem } from '@agencyos/types'

const { importCandidate, logError } = vi.hoisted(() => ({
  importCandidate: vi.fn(),
  logError: vi.fn(),
}))

vi.mock('./careers-email.service', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./careers-email.service')>()
  return { ...actual, importCareersEmailCandidate: importCandidate }
})

vi.mock('../../shared/lib/logger', () => ({ logger: { error: logError } }))

import { CareersEmailError } from './careers-email.service'
import { bulkImportCareersEmailCandidates } from './careers-email-bulk.service'

function item(messageId: string): BulkCareersEmailImportItem {
  return { messageId, attachmentId: `attachment-${messageId}`, name: `Candidate ${messageId}` }
}

describe('bulk careers email import', () => {
  beforeEach(() => vi.clearAllMocks())

  it('runs at most three imports and preserves request order', async () => {
    let active = 0
    let maxActive = 0
    const releases = new Map<string, () => void>()
    importCandidate.mockImplementation(
      async (_importerId: string, input: { messageId: string }) => {
        active += 1
        maxActive = Math.max(maxActive, active)
        await new Promise<void>((resolve) => releases.set(input.messageId, resolve))
        active -= 1
        return { id: `candidate-${input.messageId}` }
      },
    )

    const resultPromise = bulkImportCareersEmailCandidates(
      'hr-1',
      ['m-1', 'm-2', 'm-3', 'm-4', 'm-5'].map(item),
    )
    await vi.waitFor(() => expect(importCandidate).toHaveBeenCalledTimes(3))

    releases.get('m-2')?.()
    await vi.waitFor(() => expect(importCandidate).toHaveBeenCalledTimes(4))
    releases.get('m-4')?.()
    await vi.waitFor(() => expect(importCandidate).toHaveBeenCalledTimes(5))
    releases.get('m-5')?.()
    releases.get('m-3')?.()
    releases.get('m-1')?.()

    const result = await resultPromise

    expect(maxActive).toBe(3)
    expect(result.results).toEqual(
      ['m-1', 'm-2', 'm-3', 'm-4', 'm-5'].map((messageId) => ({
        messageId,
        status: 'CREATED',
        candidateId: `candidate-${messageId}`,
      })),
    )
  })

  it('returns safe per-row failures without rolling back successful rows', async () => {
    importCandidate.mockImplementation(
      async (_importerId: string, input: { messageId: string }) => {
        if (input.messageId === 'missing') {
          throw new CareersEmailError('NOT_FOUND', 'Email is no longer available')
        }
        if (input.messageId === 'broken') throw new Error('database credentials')
        return { id: 'candidate-created' }
      },
    )

    const result = await bulkImportCareersEmailCandidates(
      'hr-1',
      ['created', 'missing', 'broken'].map(item),
    )

    expect(result.results).toEqual([
      { messageId: 'created', status: 'CREATED', candidateId: 'candidate-created' },
      {
        messageId: 'missing',
        status: 'FAILED',
        code: 'NOT_FOUND',
        message: 'Email is no longer available',
      },
      {
        messageId: 'broken',
        status: 'FAILED',
        code: 'INTERNAL_ERROR',
        message: 'Candidate import failed',
      },
    ])
    expect(logError).toHaveBeenCalledOnce()
    expect(logError).toHaveBeenCalledWith(
      { err: expect.any(Error), messageId: 'broken' },
      'bulk careers email import failed',
    )
  })
})
