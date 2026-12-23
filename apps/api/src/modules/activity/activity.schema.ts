import { z } from 'zod'

function clampedInt(min: number, max: number, fallback: number) {
  return z.preprocess((value) => {
    const parsed = parseInt(String(value), 10)
    return Number.isFinite(parsed) ? Math.min(max, Math.max(min, parsed)) : fallback
  }, z.number())
}

const isValidDate = (value: string) => !isNaN(new Date(value).getTime())

export const listActivityQuerySchema = z.object({
  userId: z.string().optional(),
  entityType: z.string().optional(),
  entityId: z.string().optional(),
  startDate: z.string().refine(isValidDate, 'Invalid startDate').optional(),
  endDate: z
    .string()
    .refine((value) => isValidDate(`${value}T23:59:59.999Z`), 'Invalid endDate')
    .optional(),
  page: clampedInt(1, Number.MAX_SAFE_INTEGER, 1),
  limit: clampedInt(1, 100, 25),
})

export type ListActivityQuery = z.infer<typeof listActivityQuerySchema>
