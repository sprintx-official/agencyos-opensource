import { z } from 'zod'

export const createChecklistItemSchema = z.object({
  title: z.string().min(1).max(500),
  order: z.number().int().min(0).optional(),
})

export const updateChecklistItemSchema = z.object({
  title: z.string().min(1).max(500).optional(),
  isCompleted: z.boolean().optional(),
})

export const reorderChecklistSchema = z.object({
  items: z.array(
    z.object({
      id: z.string().uuid(),
      order: z.number().int().min(0),
    }),
  ),
})
