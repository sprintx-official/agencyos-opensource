import { describe, expect, it } from 'vitest'
import {
  clearPresignedCache,
  getPresignedRequest,
  getPresignedUrl,
  peekPresignedUrl,
  setPresignedRequest,
  setPresignedUrl,
} from './doc-image-cache'

describe('presigned URL cache', () => {
  it('clears cached URLs and in-flight requests together', () => {
    const request = Promise.resolve('presigned-url')
    setPresignedUrl('attachment-1', 'presigned-url', Date.now() + 1_000, 500)
    setPresignedRequest('attachment-1', request)

    expect(peekPresignedUrl('attachment-1')).toBe('presigned-url')
    expect(getPresignedUrl('attachment-1')).toBe('presigned-url')
    expect(getPresignedRequest('attachment-1')).toBe(request)

    clearPresignedCache()

    expect(peekPresignedUrl('attachment-1')).toBeNull()
    expect(getPresignedRequest('attachment-1')).toBeUndefined()
  })
})
