import { z } from 'zod'

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected ISO date (YYYY-MM-DD)')

const csv = () =>
  z
    .string()
    .optional()
    .transform((value) => {
      if (!value) return [] as string[]
      return value
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    })
    .pipe(z.array(z.string()))

export const fiverrDashboardFiltersSchema = z.object({
  from: isoDate.optional(),
  to: isoDate.optional(),
  channelIds: csv(),
  includeExcluded: z
    .union([z.literal('1'), z.literal('true'), z.literal('0'), z.literal('false')])
    .optional()
    .transform((v) => v === '1' || v === 'true'),
})

export type FiverrDashboardFiltersInput = z.infer<typeof fiverrDashboardFiltersSchema>
