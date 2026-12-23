import { z } from 'zod'

export const filterOperatorEnum = z.enum([
  'is',
  'is_not',
  'is_any_of',
  'is_empty',
  'is_not_empty',
  'eq',
  'neq',
  'gt',
  'lt',
  'between',
  'before',
  'after',
  'on',
  'contains',
  'is_true',
  'is_false',
])

export type FilterOperator = z.infer<typeof filterOperatorEnum>

export const filterNumericRange = z.object({
  from: z.number().nullable().optional(),
  to: z.number().nullable().optional(),
})

export const filterDateRange = z.object({
  from: z.string().nullable().optional(),
  to: z.string().nullable().optional(),
})

export const filterValueSchema = z
  .union([
    z.string(),
    z.number(),
    z.boolean(),
    z.array(z.string()),
    filterNumericRange,
    filterDateRange,
  ])
  .optional()

export type FilterValue = z.infer<typeof filterValueSchema>

export function makeFilterListSchema<F extends z.ZodTypeAny>(fieldEnum: F, max = 20) {
  const conditionSchema = z.object({
    id: z.string().min(1).max(40),
    field: fieldEnum,
    op: filterOperatorEnum,
    value: filterValueSchema,
  })
  const listSchema = z.array(conditionSchema).max(max)
  return { conditionSchema, listSchema }
}
