import { z } from 'zod'

export { createPatSchema } from '@agencyos/validation'

export const patActivityQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).default(50),
})
