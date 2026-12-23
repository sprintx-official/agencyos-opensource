import { z } from 'zod'

export const listFilesQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(200).default(50),
    type: z
      .enum(['DOCUMENT', 'IMAGE', 'SPREADSHEET', 'DESIGN', 'TRANSCRIPT', 'VIDEO', 'OTHER'])
      .optional(),
    extractionStatus: z
      .enum([
        'NOT_QUEUED',
        'PENDING',
        'PROCESSING',
        'EXTRACTED',
        'FAILED',
        'CANCELLED',
        'UNSUPPORTED',
      ])
      .optional(),
  })
  .passthrough()
