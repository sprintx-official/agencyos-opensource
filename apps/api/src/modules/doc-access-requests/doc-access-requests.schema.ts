import { z } from 'zod'

export const createRequestBodySchema = z.object({
  messageId: z.string().uuid().optional(),
})

export const docIdParamSchema = z.object({
  docId: z.string().uuid(),
})

export const requestIdParamSchema = z.object({
  requestId: z.string().uuid(),
})

export const docAndRequestParamsSchema = z.object({
  docId: z.string().uuid(),
  requestId: z.string().uuid(),
})
