// @vitest-environment jsdom

import { describe, expect, it, vi } from 'vitest'
import {
  uploadImportAttachment,
  type ImportAttachmentUploadDependencies,
} from './import-attachment-upload'

function attachmentFile(size: number): File {
  return {
    name: 'archive.zip',
    type: 'application/zip',
    size,
    slice: (start?: number, end?: number) =>
      new Blob([new Uint8Array((end ?? size) - (start ?? 0))], {
        type: 'application/zip',
      }),
  } as File
}

function dependencies(
  overrides: Partial<ImportAttachmentUploadDependencies> = {},
): ImportAttachmentUploadDependencies {
  return {
    initiate: vi.fn().mockResolvedValue({
      uploadId: 'upload-1',
      storageKey: 'attachments/imported/message-1/user-1/archive.zip',
      partSize: 64,
    }),
    signPart: vi.fn(({ partNumber }) =>
      Promise.resolve({ url: `https://r2.test/part-${partNumber}` }),
    ),
    putPart: vi.fn(async ({ partNumber, blob, onProgress }) => {
      onProgress(blob.size)
      return `"etag-${partNumber}"`
    }),
    complete: vi.fn().mockResolvedValue(undefined),
    abort: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  }
}

describe('uploadImportAttachment', () => {
  it('uploads at most three parts concurrently and completes in order', async () => {
    let active = 0
    let maxActive = 0
    const deps = dependencies({
      putPart: vi.fn(async ({ partNumber, blob, onProgress }) => {
        active += 1
        maxActive = Math.max(maxActive, active)
        await new Promise((resolve) => setTimeout(resolve, 5 - partNumber))
        onProgress(blob.size)
        active -= 1
        return `"etag-${partNumber}"`
      }),
    })
    const progress: number[] = []

    await uploadImportAttachment({
      messageId: 'message-1',
      file: attachmentFile(256),
      onProgress: (percent) => progress.push(percent),
      dependencies: deps,
    })

    expect(maxActive).toBe(3)
    expect(deps.complete).toHaveBeenCalledWith({
      messageId: 'message-1',
      uploadId: 'upload-1',
      storageKey: 'attachments/imported/message-1/user-1/archive.zip',
      fileName: 'archive.zip',
      mimeType: 'application/zip',
      fileSize: 256,
      parts: [
        { partNumber: 1, etag: '"etag-1"' },
        { partNumber: 2, etag: '"etag-2"' },
        { partNumber: 3, etag: '"etag-3"' },
        { partNumber: 4, etag: '"etag-4"' },
      ],
    })
    expect(progress.at(-1)).toBe(100)
  })

  it('requests a fresh signed URL for each retry', async () => {
    let attempts = 0
    const deps = dependencies({
      putPart: vi.fn(async ({ partNumber }) => {
        attempts += 1
        if (attempts < 3) throw new Error('temporary R2 failure')
        return `"etag-${partNumber}"`
      }),
    })

    await uploadImportAttachment({
      messageId: 'message-1',
      file: attachmentFile(32),
      dependencies: deps,
    })

    expect(deps.signPart).toHaveBeenCalledTimes(3)
    expect(deps.putPart).toHaveBeenCalledTimes(3)
    expect(deps.abort).not.toHaveBeenCalled()
  })

  it('aborts after the final failed attempt', async () => {
    const deps = dependencies({
      putPart: vi.fn().mockRejectedValue(new Error('R2 unavailable')),
    })

    await expect(
      uploadImportAttachment({
        messageId: 'message-1',
        file: attachmentFile(32),
        dependencies: deps,
      }),
    ).rejects.toThrow('R2 unavailable')

    expect(deps.putPart).toHaveBeenCalledTimes(3)
    expect(deps.complete).not.toHaveBeenCalled()
    expect(deps.abort).toHaveBeenCalledWith({
      messageId: 'message-1',
      uploadId: 'upload-1',
      storageKey: 'attachments/imported/message-1/user-1/archive.zip',
    })
  })
})
