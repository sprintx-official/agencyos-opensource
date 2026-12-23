import type PgBoss from 'pg-boss'
import { logger } from '../../shared/lib/logger'
import { isAnthropicConfigured } from '../../shared/lib/anthropic'
import { reviewConversation } from './import.bulk-review-service'
import { parseImport, reparseConversation } from './import.parser-service'
import { registerImportParseWorker, type ImportParseJobData } from './import.parse.queue'

export async function handleImportParseJob(job: PgBoss.Job<ImportParseJobData>): Promise<unknown> {
  const data = job.data

  if (data.kind === 'review') return reviewConversation(data)

  if (data.kind === 'reparse') {
    const result = await reparseConversation(data.conversationId)
    if (!result) throw new Error('Reparse failed: NOT_FOUND')
    if ('error' in result) throw new Error(`Reparse failed: ${result.error}`)
    return result
  }

  return parseImport({
    platform: data.platform,
    rawContent: data.rawContent,
    conversationId: data.conversationId,
    accountId: data.accountId,
  })
}

export async function startImportParseWorker(): Promise<void> {
  if (!isAnthropicConfigured()) {
    logger.info('import workers disabled (ANTHROPIC_API_KEY not set)')
    return
  }
  await registerImportParseWorker(async (job) => {
    try {
      return await handleImportParseJob(job)
    } catch (err) {
      logger.error({ err, jobId: job.id, kind: job.data.kind }, 'import parse job failed')
      throw err
    }
  })
  logger.info({ queues: ['import.parse', 'import.commercial-review'] }, 'import workers registered')
}
