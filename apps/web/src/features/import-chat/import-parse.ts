import type { ParseResult } from '@agencyos/types'
import { api } from '@/shared/lib/api'

type ImportParseResult = ParseResult & {
  noise?: { count: number; lines: string[] }
  metadata?: { isPromoted?: boolean }
}

const POLL_INTERVAL_MS = 1500
const MAX_POLL_ATTEMPTS = 200

async function awaitImportJob(jobId: string): Promise<unknown> {
  for (let attempt = 0; attempt < MAX_POLL_ATTEMPTS; attempt++) {
    const res = await api.get(`/import/jobs/${jobId}`)
    const job = res.data.data as {
      status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED'
      result?: unknown
      errorMessage?: string
    }
    if (job.status === 'COMPLETED') return job.result
    if (job.status === 'FAILED') throw new Error(job.errorMessage || 'Failed to parse chat')
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS))
  }
  throw new Error('Parsing timed out. Please try again.')
}

export async function parseImport(payload: {
  platform: string
  rawContent: string
  conversationId?: string
}): Promise<ImportParseResult> {
  const res = await api.post('/import/parse', payload)
  if (res.status === 202) {
    return (await awaitImportJob(res.data.data.jobId)) as ImportParseResult
  }
  return res.data.data as ImportParseResult
}

export async function reparseImportConversation(conversationId: string): Promise<unknown> {
  const res = await api.post(`/import/conversations/${conversationId}/reparse`)
  if (res.status === 202) return awaitImportJob(res.data.data.jobId)
  return res.data.data
}
