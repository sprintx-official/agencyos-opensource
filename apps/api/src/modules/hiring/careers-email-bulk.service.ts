import type {
  BulkCareersEmailImportDTO,
  BulkCareersEmailImportItem,
  BulkCareersEmailImportResult,
} from '@agencyos/types'
import { logger } from '../../shared/lib/logger'
import { CareersEmailError, importCareersEmailCandidate } from './careers-email.service'

export async function bulkImportCareersEmailCandidates(
  importedById: string,
  items: BulkCareersEmailImportItem[],
  concurrency = 3,
): Promise<BulkCareersEmailImportDTO> {
  const results = new Array<BulkCareersEmailImportResult>(items.length)
  let nextIndex = 0

  async function worker(): Promise<void> {
    while (nextIndex < items.length) {
      const index = nextIndex
      nextIndex += 1
      const item = items[index]!
      try {
        const candidate = await importCareersEmailCandidate(importedById, item)
        results[index] = {
          messageId: item.messageId,
          status: 'CREATED',
          candidateId: candidate.id,
        }
      } catch (error) {
        if (error instanceof CareersEmailError) {
          results[index] = {
            messageId: item.messageId,
            status: 'FAILED',
            code: error.code,
            message: error.message,
          }
          continue
        }
        logger.error({ err: error, messageId: item.messageId }, 'bulk careers email import failed')
        results[index] = {
          messageId: item.messageId,
          status: 'FAILED',
          code: 'INTERNAL_ERROR',
          message: 'Candidate import failed',
        }
      }
    }
  }

  const workerCount = Math.min(items.length, Math.max(1, Math.floor(concurrency)))
  await Promise.all(Array.from({ length: workerCount }, () => worker()))
  return { results }
}
