import { z } from 'zod'

export const markConversationReadBodySchema = z.preprocess(
  (body) => body ?? {},
  z.object({ throughSeq: z.number().int().min(1).optional() }),
)
