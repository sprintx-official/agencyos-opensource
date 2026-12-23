import { describe, expect, it, vi } from 'vitest'
import { syncAssetImages } from './sync-asset-images'

describe('syncAssetImages', () => {
  it('deletes removed images in parallel, uploads once, and invalidates once', async () => {
    const started: string[] = []
    let uploadStarted = false
    const deleteImage = vi.fn((imageId: string) => {
      started.push(imageId)
      return new Promise<void>((resolve) => setTimeout(resolve, imageId === 'a' ? 20 : 5))
    })
    const uploadImages = vi.fn(async () => {
      uploadStarted = true
    })
    const invalidateAssets = vi.fn(async () => {})

    await syncAssetImages({
      assetId: 'asset-1',
      removedImageIds: ['a', 'b'],
      pendingFiles: [new File(['x'], 'one.png', { type: 'image/png' })],
      deleteImage,
      uploadImages,
      invalidateAssets,
    })

    expect(started).toEqual(['a', 'b'])
    expect(uploadStarted).toBe(true)
    expect(deleteImage).toHaveBeenCalledTimes(2)
    expect(uploadImages).toHaveBeenCalledWith('asset-1', expect.any(Array))
    expect(invalidateAssets).toHaveBeenCalledTimes(1)
  })

  it('skips invalidation when there are no image changes', async () => {
    const invalidateAssets = vi.fn(async () => {})

    await syncAssetImages({
      assetId: 'asset-1',
      removedImageIds: [],
      pendingFiles: [],
      deleteImage: vi.fn(),
      uploadImages: vi.fn(),
      invalidateAssets,
    })

    expect(invalidateAssets).not.toHaveBeenCalled()
  })
})
