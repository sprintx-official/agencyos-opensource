import { z } from 'zod'
import { MAX_WAIT_SECONDS } from './computer-orders.service'

export const nextOrderQuerySchema = z.object({
  waitSeconds: z.coerce.number().int().min(0).max(MAX_WAIT_SECONDS).default(MAX_WAIT_SECONDS),
})

export const orderParamsSchema = z.object({ id: z.string().uuid() })

export const finishOrderSchema = z.object({
  status: z.enum(['done', 'failed']),
  result: z.string().trim().min(1).max(20_000),
})
