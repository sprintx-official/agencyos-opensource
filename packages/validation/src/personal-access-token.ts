import { z } from 'zod'

export const PAT_SCOPES = [
  'bd:read',
  'bd:redact-finance',
  'finance:read',
  'computer:receive',
] as const
export const patScopeSchema = z.enum(PAT_SCOPES)

export const createPatSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(80),
  scopes: z.array(patScopeSchema).min(1).default(['bd:read']),
  // null = never expires; otherwise ISO datetime
  expiresAt: z.string().datetime({ offset: true }).nullable().default(null),
})
