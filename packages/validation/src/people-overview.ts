import { z } from 'zod'

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/
const MAX_RANGE_DAYS = 62
const MS_PER_DAY = 86_400_000

function rangeDays(from: string, to: string): number {
  return (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / MS_PER_DAY + 1
}

export const peopleOverviewRangeSchema = z
  .object({
    from: z.string().regex(ISO_DATE, 'from must be YYYY-MM-DD format'),
    to: z.string().regex(ISO_DATE, 'to must be YYYY-MM-DD format'),
  })
  .refine((v) => v.from <= v.to, { message: 'from must be on or before to', path: ['to'] })
  .refine((v) => rangeDays(v.from, v.to) <= MAX_RANGE_DAYS, {
    message: `Range must be ${MAX_RANGE_DAYS} days or fewer`,
    path: ['to'],
  })

export const peopleDayDetailSchema = z.object({
  userId: z.string().uuid('Invalid user ID'),
  date: z.string().regex(ISO_DATE, 'date must be YYYY-MM-DD format'),
})
