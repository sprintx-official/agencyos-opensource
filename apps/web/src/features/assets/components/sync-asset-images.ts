interface SyncAssetImagesInput {
  assetId: string
  removedImageIds: string[]
  pendingFiles: File[]
  deleteImage: (imageId: string) => Promise<unknown>
  uploadImages: (assetId: string, files: File[]) => Promise<unknown>
  invalidateAssets: () => Promise<unknown>
}

export async function syncAssetImages({
  assetId,
  removedImageIds,
  pendingFiles,
  deleteImage,
  uploadImages,
  invalidateAssets,
}: SyncAssetImagesInput) {
  const hasChanges = removedImageIds.length > 0 || pendingFiles.length > 0
  if (!hasChanges) return

  await Promise.all(removedImageIds.map((imageId) => deleteImage(imageId)))

  if (pendingFiles.length > 0) {
    await uploadImages(assetId, pendingFiles)
  }

  await invalidateAssets()
}
