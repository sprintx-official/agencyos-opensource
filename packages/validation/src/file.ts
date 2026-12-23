import { z } from 'zod'

export const shareFileSchema = z.object({
  users: z.array(z.object({ userId: z.string().uuid() })).min(1),
})

export const enablePublicFileSchema = z.object({
  password: z.string().min(4).max(100).optional(),
})
