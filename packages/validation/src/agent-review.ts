import { z } from 'zod'

export const agentRedactionsSchema = z
  .array(
    z
      .object({
        start: z.number().int().min(0),
        end: z.number().int().min(1),
      })
      .refine((range) => range.end > range.start, 'Redaction must contain text'),
  )
  .max(500)
  .transform((ranges) => {
    const merged: Array<{ start: number; end: number }> = []
    for (const range of [...ranges].sort((a, b) => a.start - b.start)) {
      const previous = merged.at(-1)
      if (previous && range.start <= previous.end) previous.end = Math.max(previous.end, range.end)
      else merged.push({ ...range })
    }
    return merged
  })

export const agentReviewInputSchema = z.object({
  redactions: agentRedactionsSchema,
  approved: z.boolean(),
  detectionStatus: z.enum(['complete', 'failed']).optional(),
})
