export type ExtractionStatusUi =
  | 'NOT_QUEUED'
  | 'PENDING'
  | 'PROCESSING'
  | 'EXTRACTED'
  | 'FAILED'
  | 'CANCELLED'
  | 'UNSUPPORTED'

export interface ExtractionRecord {
  attachmentId: string
  status: ExtractionStatusUi
  extractor: string | null
  extractorVer: string | null
  bundleRoot: string | null
  manifest: {
    main?: string
    transcript?: string
    figures?: Array<{ id: string; path: string; page?: number; caption?: string | null }>
    frames?: Array<{ timestampSec: number; path: string }>
  }
  pages: number | null
  durationSec: number | null
  wordCount: number | null
  detectedLang: string | null
  errorCode: string | null
  errorMessage: string | null
  attemptCount: number
  queuedAt: string
  startedAt: string | null
  extractedAt: string | null
}

export interface AuditEntry {
  id: string
  attachmentId: string
  event: string
  actorUserId: string | null
  extractor: string | null
  extractorVer: string | null
  errorCode: string | null
  metadata: Record<string, unknown> | null
  createdAt: string
}

export interface QueueDashboard {
  pending: number
  processing: number
  failedLast24h: number
  extractedToday: number
  perFormat: Array<{ extractor: string; count: number }>
}

export interface ExtractorVersionInfo {
  extractorVersion: string
  doclingVersion: string
  tikaVersion: string
  whisperModel: string
  ocrLanguages: string
}
