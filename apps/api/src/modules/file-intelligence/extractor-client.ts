import { Agent } from 'undici'
import { logger } from '../../shared/lib/logger'

// Node's global fetch (Undici) defaults to a 5-minute headers/body timeout, which is
// shorter than a slow CPU-only Whisper transcription can take. The /extract response
// only arrives once the whole job finishes, so without this the client gives up and
// throws "fetch failed" while the extractor keeps working in the background — the job
// never actually dies, it just looks like it failed and gets retried on top of itself.
const EXTRACT_AGENT = new Agent({
  headersTimeout: 12 * 60 * 60 * 1000,
  bodyTimeout: 12 * 60 * 60 * 1000,
})

interface ExtractorRequest {
  attachmentId: string
  storageKey: string
  mimeType: string
  jobId: string
  options?: Record<string, unknown>
}

interface ExtractorResponse {
  extractor: string
  extractor_ver: string
  pages: number | null
  duration_sec: number | null
  word_count: number | null
  detected_lang: string | null
  detected_lang_conf: number | null
  manifest: Record<string, unknown>
  bundle_root: string
}

interface ExtractorVersion {
  extractorVersion: string
  doclingVersion: string
  tikaVersion: string
  whisperModel: string
  ocrLanguages: string
}

class ExtractorClient {
  // Env vars are read on first call so startup doesn't crash when sidecar isn't configured
  private getConfig(): { baseURL: string; secret: string } {
    const baseURL = process.env.EXTRACTOR_URL
    const secret = process.env.EXTRACTOR_SHARED_SECRET
    if (!baseURL) throw new Error('EXTRACTOR_URL not set')
    if (!secret) throw new Error('EXTRACTOR_SHARED_SECRET not set')
    return { baseURL: baseURL.replace(/\/$/, ''), secret }
  }

  private headers(): Record<string, string> {
    const { secret } = this.getConfig()
    return { 'content-type': 'application/json', 'x-extractor-secret': secret }
  }

  private async post<T>(
    path: string,
    body: unknown,
    opts: { timeoutMs?: number; longRunning?: boolean } = {},
  ): Promise<T> {
    const { timeoutMs = 12 * 60 * 60 * 1000, longRunning = false } = opts
    const { baseURL } = this.getConfig()
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    try {
      const res = await fetch(`${baseURL}${path}`, {
        method: 'POST',
        headers: this.headers(),
        body: JSON.stringify(body),
        signal: controller.signal,
        // Only the long-running /extract call needs Undici's headers/body timeout raised
        // past its 5-minute default — a stuck /cancel should still fail fast.
        ...(longRunning ? { dispatcher: EXTRACT_AGENT } : {}),
      } as unknown as RequestInit)
      if (!res.ok) {
        const text = await res.text().catch(() => '')
        throw new Error(`extractor ${path} returned ${res.status}: ${text}`)
      }
      return res.json() as Promise<T>
    } finally {
      clearTimeout(timer)
    }
  }

  // GET endpoints (/health, /version) are status checks — bail fast so a dead
  // sidecar can't hang the settings dashboard for hours.
  private async get<T>(path: string, timeoutMs = 5000): Promise<T> {
    const { baseURL } = this.getConfig()
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    try {
      const res = await fetch(`${baseURL}${path}`, {
        headers: this.headers(),
        signal: controller.signal,
      })
      if (!res.ok) {
        const text = await res.text().catch(() => '')
        throw new Error(`extractor ${path} returned ${res.status}: ${text}`)
      }
      return (await res.json()) as T
    } finally {
      clearTimeout(timer)
    }
  }

  async extract(req: ExtractorRequest): Promise<ExtractorResponse> {
    return this.post<ExtractorResponse>('/extract', req, { longRunning: true })
  }

  async cancel(jobId: string): Promise<void> {
    try {
      await this.post('/cancel', { jobId }, { timeoutMs: 5000 })
    } catch (err) {
      logger.warn({ err, jobId }, 'extractor cancel failed (non-fatal)')
    }
  }

  async version(): Promise<ExtractorVersion> {
    return this.get<ExtractorVersion>('/version')
  }

  async health(): Promise<boolean> {
    try {
      const data = await this.get<{ ok: boolean }>('/health')
      return !!data?.ok
    } catch {
      return false
    }
  }
}

export const extractorClient = new ExtractorClient()
