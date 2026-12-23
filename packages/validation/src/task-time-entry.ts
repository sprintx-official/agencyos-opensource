import { z } from 'zod'

export const createTaskTimeEntrySchema = z.object({
  userId: z.string().uuid().optional(),
  hours: z
    .number()
    .min(0.01)
    .max(24)
    .transform((v) => Math.round(v * 100) / 100),
  date: z
    .string()
    .datetime()
    .or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)),
  description: z.string().max(1000).optional().or(z.literal('')),
})

export const updateTaskTimeEntrySchema = createTaskTimeEntrySchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'At least one field is required')

export const stopTaskTimerSchema = z.object({
  userId: z.string().uuid().optional(),
})
