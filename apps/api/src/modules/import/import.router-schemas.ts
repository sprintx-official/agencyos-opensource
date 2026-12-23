import { z } from 'zod'
import { HttpError } from '../../shared/lib/http-error'

const page = z.coerce.number().int().min(1).catch(1)
const pageSize = (fallback: number, max: number) =>
  z.coerce
    .number()
    .int()
    .min(1)
    .catch(fallback)
    .transform((n) => Math.min(n, max))

export const matchNamesBodySchema = z.object({
  names: z.array(z.string()).min(1, 'names array required'),
})

export const detectQuerySchema = z.object({
  handle: z.string().trim().catch('').default(''),
  platform: z
    .string()
    .catch('')
    .default('')
    .transform((v) => v.toUpperCase()),
})

export const batchesQuerySchema = z.object({
  page,
  limit: pageSize(50, 100),
  accountId: z.string().optional(),
  projectId: z.string().optional(),
})

export const conversationsQuerySchema = z.object({
  page,
  limit: pageSize(50, 100),
  scope: z
    .enum(['internal', 'imported'], { error: 'scope must be one of: internal, imported' })
    .optional(),
  filter: z
    .enum(['unread', 'pinned'], { error: 'filter must be one of: unread, pinned' })
    .optional(),
  accountId: z.string().optional(),
  includeProjectChats: z.string().optional(),
  projectId: z.string().optional(),
  platform: z.string().optional(),
  search: z.string().optional(),
})

export const messagesQuerySchema = z.object({
  limit: z.coerce
    .number()
    .int()
    .catch(50)
    .transform((n) => Math.min(Math.max(n || 50, 1), 200)),
  cursor: z.string().optional(),
  cursorId: z.string().optional(),
  direction: z.string().catch('older').default('older'),
})

export const salesChannelBodySchema = z.object({
  salesChannelId: z.string().min(1).nullable(),
})

export const conversationIdParamSchema = z.object({
  conversationId: z.string().uuid('Invalid conversation id'),
})

export const reviewCursorQuerySchema = z.object({
  cursor: z.string().uuid('Invalid review cursor').optional(),
})

export const reviewJobParamSchema = z.object({
  jobId: z.string().uuid('Invalid job id'),
})

export function errorFromTable(table: Record<string, [number, string, string]>, key: string) {
  const [status, code, message] = table[key] ?? [400, 'INVALID_INPUT', 'Bad request']
  return new HttpError(status, code, message)
}
