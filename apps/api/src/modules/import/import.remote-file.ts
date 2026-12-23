import path from 'node:path'

export const REMOTE_IMPORT_FILE_MAX_BYTES = 25 * 1024 * 1024
const MAX_REDIRECTS = 3
const DOWNLOAD_TIMEOUT_MS = 30_000

export class RemoteFileError extends Error {}

export function isAllowedFiverrFileUrl(raw: string): boolean {
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    return false
  }
  if (url.protocol !== 'https:' || url.username || url.password || url.port) return false
  const host = url.hostname.toLowerCase()
  return (
    host === 'fiverr.com' ||
    host.endsWith('.fiverr.com') ||
    host.endsWith('.fiverrcdn.com') ||
    host === 'fiverr-res.cloudinary.com'
  )
}

export async function downloadFiverrFile(
  rawUrl: string,
  fetchImpl: typeof fetch = fetch,
): Promise<{ buffer: Buffer; mimeType: string | null }> {
  let current = rawUrl
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    if (!isAllowedFiverrFileUrl(current)) {
      throw new RemoteFileError(`Not a Fiverr file link: ${safeHost(current)}`)
    }
    const res = await fetchImpl(current, {
      redirect: 'manual',
      signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS),
    })
    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get('location')
      if (!location) throw new RemoteFileError(`Redirect without a location (${res.status})`)
      current = new URL(location, current).toString()
      continue
    }
    if (!res.ok || !res.body) throw new RemoteFileError(`Download failed (${res.status})`)
    const declared = Number(res.headers.get('content-length') ?? 0)
    if (declared > REMOTE_IMPORT_FILE_MAX_BYTES) throw tooLarge()
    const buffer = await readCapped(res.body)
    if (buffer.length === 0) throw new RemoteFileError('File is empty')
    const contentType = res.headers.get('content-type')?.split(';')[0].trim() || null
    return { buffer, mimeType: contentType }
  }
  throw new RemoteFileError('Too many redirects')
}

export function safeImportFileName(name: string): string {
  const base = path.basename(name.replace(/\\/g, '/')).trim()
  return base.slice(0, 200) || 'file'
}

async function readCapped(body: ReadableStream<Uint8Array>): Promise<Buffer> {
  const reader = body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.byteLength
    if (total > REMOTE_IMPORT_FILE_MAX_BYTES) {
      await reader.cancel()
      throw tooLarge()
    }
    chunks.push(value)
  }
  return Buffer.concat(chunks)
}

function tooLarge() {
  return new RemoteFileError(`File is over ${REMOTE_IMPORT_FILE_MAX_BYTES / 1024 / 1024} MB`)
}

function safeHost(raw: string): string {
  try {
    return new URL(raw).hostname || 'invalid link'
  } catch {
    return 'invalid link'
  }
}
