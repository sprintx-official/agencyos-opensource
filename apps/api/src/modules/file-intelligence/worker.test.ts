import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '../../shared/lib/prisma'
import {
  classifyExtractionError,
  enqueueAttachmentExtraction,
  isExtractorConfigured,
} from './worker'

vi.mock('../../shared/lib/prisma', () => ({
  prisma: {
    attachmentExtraction: {
      create: vi.fn(),
    },
  },
}))

vi.mock('../../shared/lib/logger', () => ({
  logger: {
    debug: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
  },
}))

const attachmentExtractionMock = vi.mocked(prisma.attachmentExtraction)

describe('file-intelligence worker error handling', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    delete process.env.EXTRACTOR_URL
    delete process.env.EXTRACTOR_SHARED_SECRET
  })

  it('classifies an unreachable extractor fetch failure as a network error', () => {
    expect(classifyExtractionError('fetch failed')).toBe('network_error')
    expect(classifyExtractionError('TypeError: failed to fetch')).toBe('network_error')
    expect(classifyExtractionError('connect ECONNREFUSED 127.0.0.1:8080')).toBe('network_error')
  })

  it('does not create a pending extraction row when the extractor is not configured', async () => {
    await enqueueAttachmentExtraction({
      attachmentId: 'attachment-1',
      storageKey: 'attachments/file.txt',
      mimeType: 'text/plain',
      fileName: 'file.txt',
      fileSize: 12,
    })

    expect(attachmentExtractionMock.create).not.toHaveBeenCalled()
  })

  it('requires both extractor URL and shared secret before enabling extraction', () => {
    process.env.EXTRACTOR_URL = 'http://localhost:8080'
    expect(isExtractorConfigured()).toBe(false)

    process.env.EXTRACTOR_SHARED_SECRET = 'devsecret'
    expect(isExtractorConfigured()).toBe(true)
  })
})
