import { z } from 'zod'

export const requestExtractionSchema = z.object({
  attachmentId: z.string().uuid(),
  priority: z.enum(['user', 'background']).optional().default('user'),
})

export const searchFilesSchema = z.object({
  query: z.string().min(1).max(500),
  accountId: z.string().uuid().optional(),
  projectId: z.string().uuid().optional(),
  mimeType: z.string().optional(),
  dateFrom: z.string().datetime().optional(),
  dateTo: z.string().datetime().optional(),
  limit: z.number().int().min(1).max(100).default(20),
})

export const searchMessagesSchema = z.object({
  query: z.string().min(1).max(500),
  accountId: z.string().uuid().optional(),
  projectId: z.string().uuid().optional(),
  conversationId: z.string().uuid().optional(),
  dateFrom: z.string().datetime().optional(),
  dateTo: z.string().datetime().optional(),
  limit: z.number().int().min(1).max(100).default(20),
})

export const searchMeetingsSchema = z.object({
  query: z.string().min(1).max(500),
  accountId: z.string().uuid().optional(),
  projectId: z.string().uuid().optional(),
  dateFrom: z.string().datetime().optional(),
  dateTo: z.string().datetime().optional(),
  limit: z.number().int().min(1).max(100).default(20),
})

export const searchDocsSchema = z.object({
  query: z.string().min(1).max(500),
  accountId: z.string().uuid().optional(),
  projectId: z.string().uuid().optional(),
  dateFrom: z.string().datetime().optional(),
  dateTo: z.string().datetime().optional(),
  limit: z.number().int().min(1).max(100).default(20),
})

export const backfillSchema = z.object({
  accountId: z.string().uuid().optional(),
  projectId: z.string().uuid().optional(),
  mimeType: z.string().optional(),
  dateFrom: z.string().datetime().optional(),
  dateTo: z.string().datetime().optional(),
})
