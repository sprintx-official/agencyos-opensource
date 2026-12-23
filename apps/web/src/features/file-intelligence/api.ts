import { api } from '@/shared/lib/api'
import type { ExtractionRecord, AuditEntry, QueueDashboard, ExtractorVersionInfo } from './types'

interface ExtractionContent {
  status: string
  extractor: string | null
  detectedLang: string | null
  pages: number | null
  durationSec: number | null
  wordCount: number | null
  errorCode: string | null
  errorMessage: string | null
  markdown: string | null
  markdownTooLarge: boolean
  transcript: string | null
  figures: Array<{ id: string; url: string; page: number | null; caption: string | null }>
  frames: Array<{ timestampSec: number; url: string }>
  originalUrl: string | null
}

export async function fetchExtractionContent(
  attachmentId: string,
): Promise<ExtractionContent | null> {
  try {
    const { data } = await api.get<{ data: ExtractionContent }>(
      `/file-intelligence/extraction/${attachmentId}/content`,
    )
    return data.data
  } catch {
    return null
  }
}

export async function fetchExtractionAudit(attachmentId: string): Promise<AuditEntry[]> {
  const { data } = await api.get<{ data: AuditEntry[] }>(
    `/file-intelligence/extraction/${attachmentId}/audit`,
  )
  return data.data
}

export async function retryExtraction(attachmentId: string): Promise<void> {
  await api.post(`/file-intelligence/extraction/${attachmentId}/retry`)
}

export async function cancelExtraction(attachmentId: string): Promise<void> {
  await api.post(`/file-intelligence/extraction/${attachmentId}/cancel`)
}

export async function reextractFile(attachmentId: string): Promise<void> {
  await api.post(`/file-intelligence/extraction/${attachmentId}/reextract`)
}

export async function makeProjectAiReady(projectId: string): Promise<{ queued: number }> {
  const { data } = await api.post<{ data: { queued: number } }>(
    `/file-intelligence/extraction/project/${projectId}/make-ai-ready`,
  )
  return data.data
}

interface BackfillBody {
  accountId?: string
  projectId?: string
  mimeType?: string
  dateFrom?: string
  dateTo?: string
}

export async function startBackfill(body: BackfillBody): Promise<{ queued: number }> {
  const { data } = await api.post<{ data: { queued: number } }>(
    `/file-intelligence/extraction/backfill`,
    body,
  )
  return data.data
}

interface DashboardResponse {
  dashboard: QueueDashboard
  recentFailures: Array<
    ExtractionRecord & { attachment: { id: string; fileName: string; mimeType: string } }
  >
  extractorVersion: ExtractorVersionInfo | null
}

export async function fetchDashboard(): Promise<DashboardResponse> {
  const { data } = await api.get<{ data: DashboardResponse }>(
    `/file-intelligence/extraction/dashboard`,
  )
  return data.data
}

export interface SearchHit {
  attachmentId: string
  fileName: string
  mimeType: string
  accountId: string | null
  projectId: string | null
  snippet: string
  score: number
  extractionStatus: string
  manifestPreview: { figureCount: number; transcript: boolean; main: boolean }
}

export async function searchFiles(args: {
  query: string
  accountId?: string
  projectId?: string
  mimeType?: string
  limit?: number
}): Promise<{ items: SearchHit[]; totalCount: number; hasMore: boolean }> {
  const { data } = await api.post<{
    data: { items: SearchHit[]; totalCount: number; hasMore: boolean }
  }>(`/file-intelligence/search`, args)
  return data.data
}
