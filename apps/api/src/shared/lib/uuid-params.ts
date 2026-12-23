import { z } from 'zod'

export const idParamSchema = z.object({ id: z.string().uuid() })

export const idMessageParamSchema = z.object({
  id: z.string().uuid(),
  messageId: z.string().uuid(),
})

export const idUserParamSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid(),
})
