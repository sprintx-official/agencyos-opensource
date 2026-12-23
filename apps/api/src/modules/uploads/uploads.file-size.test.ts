import { describe, expect, it } from 'vitest'
import {
  boundedAttachmentFileSize,
  numericAttachmentFileSize,
  projectAttachmentFileSize,
} from './uploads.file-size'

describe('attachment file size compatibility', () => {
  it('stores a bounded legacy size and restores the exact safe integer', () => {
    const fileSize = 50 * 1024 * 1024 * 1024

    expect(boundedAttachmentFileSize(fileSize)).toBe(2_147_483_647)
    expect(numericAttachmentFileSize(String(fileSize), 2_147_483_647)).toBe(fileSize)
    expect(
      projectAttachmentFileSize({
        id: 'attachment-1',
        fileSize: 2_147_483_647,
        exactFileSize: String(fileSize),
      }),
    ).toEqual({ id: 'attachment-1', fileSize })
  })

  it('falls back to the legacy size for invalid exact values', () => {
    expect(numericAttachmentFileSize('not-a-size', 42)).toBe(42)
    expect(numericAttachmentFileSize('-1', 42)).toBe(42)
    expect(numericAttachmentFileSize(undefined, 42)).toBe(42)
  })
})
