const MAX_CONCURRENCY = 3
const MAX_ATTEMPTS = 3

interface MultipartIdentity {
  uploadId: string
  storageKey: string
}

export interface PutPartInput {
  partNumber: number
  url: string
  blob: Blob
  onProgress: (loaded: number) => void
}

interface MultipartOps<TResult> {
  initiate(): Promise<MultipartIdentity & { partSize: number }>
  signPart(identity: MultipartIdentity, partNumber: number): Promise<{ url: string }>
  putPart(input: PutPartInput): Promise<string>
  complete(
    identity: MultipartIdentity,
    parts: Array<{ partNumber: number; etag: string }>,
  ): Promise<TResult>
  abort(identity: MultipartIdentity): Promise<void>
}

export function getPartRanges(fileSize: number, partSize: number) {
  if (!Number.isSafeInteger(fileSize) || fileSize <= 0) throw new Error('Invalid file size')
  if (!Number.isSafeInteger(partSize) || partSize <= 0) throw new Error('Invalid upload part size')
  const ranges: Array<{ partNumber: number; start: number; end: number }> = []
  for (let start = 0, partNumber = 1; start < fileSize; start += partSize, partNumber += 1) {
    ranges.push({ partNumber, start, end: Math.min(fileSize, start + partSize) })
  }
  return ranges
}

export function putPartXhr({ url, blob, onProgress }: PutPartInput): Promise<string> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest()
    request.open('PUT', url)
    request.upload.addEventListener('progress', (event) => onProgress(event.loaded))
    request.addEventListener('load', () => {
      if (request.status < 200 || request.status >= 300) {
        reject(new Error(`File upload failed with status ${request.status}`))
        return
      }
      const etag = request.getResponseHeader('ETag')
      if (etag) resolve(etag)
      else reject(new Error('Storage did not return an ETag'))
    })
    request.addEventListener('error', () => reject(new Error('File upload failed')))
    request.addEventListener('abort', () => reject(new Error('File upload was cancelled')))
    request.send(blob)
  })
}

export async function runMultipartUpload<TResult>(
  file: File,
  ops: MultipartOps<TResult>,
  onProgress?: (percent: number) => void,
): Promise<TResult> {
  const started = await ops.initiate()
  const identity = { uploadId: started.uploadId, storageKey: started.storageKey }
  const ranges = getPartRanges(file.size, started.partSize)
  const loadedByPart = new Map<number, number>()
  const completed: Array<{ partNumber: number; etag: string }> = []
  let cursor = 0
  let failure: unknown

  const report = () => {
    const loaded = [...loadedByPart.values()].reduce((total, value) => total + value, 0)
    onProgress?.(Math.min(100, Math.max(0, Math.round((loaded / file.size) * 100))))
  }

  const uploadPart = async (range: (typeof ranges)[number]) => {
    const blob = file.slice(range.start, range.end)
    let lastError: unknown
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
      loadedByPart.set(range.partNumber, 0)
      report()
      try {
        const { url } = await ops.signPart(identity, range.partNumber)
        const etag = await ops.putPart({
          partNumber: range.partNumber,
          url,
          blob,
          onProgress: (loaded) => {
            loadedByPart.set(range.partNumber, Math.min(blob.size, Math.max(0, loaded)))
            report()
          },
        })
        loadedByPart.set(range.partNumber, blob.size)
        completed.push({ partNumber: range.partNumber, etag })
        report()
        return
      } catch (err) {
        lastError = err
      }
    }
    throw lastError
  }

  const worker = async () => {
    while (!failure) {
      const range = ranges[cursor]
      cursor += 1
      if (!range) return
      try {
        await uploadPart(range)
      } catch (err) {
        failure = err
      }
    }
  }

  try {
    onProgress?.(0)
    await Promise.all(Array.from({ length: Math.min(MAX_CONCURRENCY, ranges.length) }, worker))
    if (failure) throw failure
    completed.sort((left, right) => left.partNumber - right.partNumber)
    return await ops.complete(identity, completed)
  } catch (err) {
    await ops.abort(identity).catch(() => undefined)
    throw err
  }
}
