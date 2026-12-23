import { z } from 'zod'

export const subscribeBodySchema = z.object({
  kind: z.literal('WEB'),
  endpoint: z.string().url(),
  keys: z.object({
    p256dh: z.string().min(1),
    auth: z.string().min(1),
  }),
  userAgent: z.string().optional(),
})

export const unsubscribeBodySchema = z.object({
  endpointOrToken: z.string().min(1),
})

export type SubscribeBody = z.infer<typeof subscribeBodySchema>
export type UnsubscribeBody = z.infer<typeof unsubscribeBodySchema>
