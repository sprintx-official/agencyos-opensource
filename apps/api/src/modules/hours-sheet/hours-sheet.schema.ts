import { z } from 'zod'

const dateString = (label: string) =>
  z.string({ error: `${label} is required (YYYY-MM-DD)` }).regex(/^\d{4}-\d{2}-\d{2}$/, {
    error: `${label} is required (YYYY-MM-DD)`,
  })

export const weekQuerySchema = z.object({
  weekStart: dateString('weekStart'),
  projectId: z.string().optional(),
  accountId: z.string().optional(),
})

export const exportQuerySchema = z.object({
  weekStart: dateString('weekStart'),
  weekEnd: dateString('weekEnd'),
  userId: z.string().optional(),
})

export type WeekQuery = z.infer<typeof weekQuerySchema>
export type ExportQuery = z.infer<typeof exportQuerySchema>
