import { z } from 'zod'

export const conversationMediaQuerySchema = z.object({
  type: z.enum(['media', 'files', 'links']),
  cursor: z.string().datetime().optional(),
  cursorId: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
})
