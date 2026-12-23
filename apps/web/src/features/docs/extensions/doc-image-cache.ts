type PresignedUrlEntry = {
  url: string
  expiresAt: number
}

const presignedUrls = new Map<string, PresignedUrlEntry>()
const presignedRequests = new Map<string, Promise<string>>()

export function peekPresignedUrl(attachmentId: string): string | null {
  return presignedUrls.get(attachmentId)?.url ?? null
}

export function getPresignedUrl(attachmentId: string, now = Date.now()): string | null {
  const cached = presignedUrls.get(attachmentId)
  if (!cached) return null
  if (cached.expiresAt <= now) {
    presignedUrls.delete(attachmentId)
    return null
  }
  presignedUrls.delete(attachmentId)
  presignedUrls.set(attachmentId, cached)
  return cached.url
}

export function setPresignedUrl(
  attachmentId: string,
  url: string,
  expiresAt: number,
  maxEntries: number,
): void {
  presignedUrls.set(attachmentId, { url, expiresAt })
  while (presignedUrls.size > maxEntries) {
    const oldest = presignedUrls.keys().next().value
    if (oldest === undefined) return
    presignedUrls.delete(oldest)
  }
}

export function getPresignedRequest(attachmentId: string): Promise<string> | undefined {
  return presignedRequests.get(attachmentId)
}

export function setPresignedRequest(attachmentId: string, request: Promise<string>): void {
  presignedRequests.set(attachmentId, request)
}

export function deletePresignedRequest(attachmentId: string): void {
  presignedRequests.delete(attachmentId)
}

export function clearPresignedCache(): void {
  presignedUrls.clear()
  presignedRequests.clear()
}
