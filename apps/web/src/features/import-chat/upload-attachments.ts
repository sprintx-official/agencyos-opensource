import { api } from '@/shared/lib/api'

interface UploadAttachmentsParams {
  // Keyed by `${msgIdx}-${refIdx}`.
  attachmentFiles: Record<string, File>
  importedMessages: Array<{ id: string }>
  // The API caps files per request at 50 (multer maxCount).
  batchSize?: number
  concurrency?: number
  onProgress?: (completed: number, total: number) => void
}

interface UploadAttachmentsResult {
  uploaded: number
  failedFileNames: string[]
}

export async function uploadAttachmentsChunked(
  params: UploadAttachmentsParams,
): Promise<UploadAttachmentsResult> {
  const { attachmentFiles, importedMessages, batchSize = 50, concurrency = 2, onProgress } = params
  const entries = Object.entries(attachmentFiles)
  if (entries.length === 0) return { uploaded: 0, failedFileNames: [] }

  const batches: (typeof entries)[] = []
  for (let i = 0; i < entries.length; i += batchSize) {
    batches.push(entries.slice(i, i + batchSize))
  }

  const total = entries.length
  let completed = 0
  const failedFileNames: string[] = []

  async function uploadBatch(batch: typeof entries): Promise<void> {
    const formData = new FormData()
    const messageIds: (string | null)[] = []
    for (const [key, file] of batch) {
      const [msgIdx] = key.split('-').map(Number)
      const dbMsg = importedMessages[msgIdx]
      formData.append('files', file)
      messageIds.push(dbMsg?.id ?? null)
    }
    formData.append('messageIds', JSON.stringify(messageIds))
    try {
      await api.post('/uploads/import-attachments', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
    } catch {
      for (const [, file] of batch) failedFileNames.push(file.name)
    }
    completed += batch.length
    onProgress?.(completed, total)
  }

  let cursor = 0
  async function worker() {
    while (cursor < batches.length) {
      const myIdx = cursor++
      if (myIdx >= batches.length) break
      await uploadBatch(batches[myIdx])
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, batches.length) }, worker))

  return { uploaded: total - failedFileNames.length, failedFileNames }
}
