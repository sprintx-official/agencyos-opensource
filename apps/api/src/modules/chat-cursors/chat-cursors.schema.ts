import { z } from 'zod'

const seq = z.number().int().min(0)

export const advanceCursorSchema = z
  .object({ deliveredSeq: seq.optional(), readSeq: seq.optional() })
  .refine(
    (b) => b.deliveredSeq !== undefined || b.readSeq !== undefined,
    'deliveredSeq or readSeq required',
  )
