import { z } from 'zod'

const blockerStatusEnum = z.enum(['PENDING', 'IN_PROGRESS', 'RESOLVED'])

// Accepts '' (form unset), null, undefined, or YYYY-MM-DD / ISO 8601.
// emptyToNull on the service side normalises '' → null before persisting.
const dateOrDateTimeNullable = z
  .string()
  .regex(/^(\d{4}-\d{2}-\d{2}(T.*)?)?$/, 'Date must be YYYY-MM-DD or ISO 8601')
  .nullable()
  .optional()

const requiredDate = z
  .string()
  .min(1, 'Due date is required')
  .regex(/^\d{4}-\d{2}-\d{2}(T.*)?$/, 'Date must be YYYY-MM-DD or ISO 8601')

const optionalText = (max: number) => z.string().max(max).nullable().optional()

const optionalUuidNullable = z
  .union([z.string().uuid(), z.literal('')])
  .nullable()
  .optional()

export const createBlockerSchema = z
  .object({
    title: z.string().min(1, 'Title is required').max(200),
    blockerFrom: optionalText(200),
    description: optionalText(5000),
    status: blockerStatusEnum.optional(),
    dueDate: requiredDate,
    assignedToId: z
      .union([z.string().uuid(), z.literal('')])
      .optional()
      .transform((v) => (v === '' ? undefined : v)),
    projectId: optionalUuidNullable,
    accountId: optionalUuidNullable,
    deliverableId: optionalUuidNullable,
  })
  .strict()

export const updateBlockerSchema = z
  .object({
    title: z.string().min(1).max(200).optional(),
    blockerFrom: optionalText(200),
    description: optionalText(5000),
    status: blockerStatusEnum.optional(),
    dueDate: dateOrDateTimeNullable,
    assignedToId: z.string().uuid().optional(),
    projectId: optionalUuidNullable,
    accountId: optionalUuidNullable,
    deliverableId: optionalUuidNullable,
  })
  .strict()
  .refine((d) => Object.keys(d).length > 0, { message: 'No fields to update' })

export const updateBlockerStatusSchema = z
  .object({
    status: blockerStatusEnum,
  })
  .strict()

export const blockerStatsQuerySchema = z.object({
  projectId: z.string().uuid().optional(),
})

export const listBlockerQuerySchema = z.object({
  status: blockerStatusEnum.optional(),
  assignedToId: z.string().uuid().optional(),
  assignedToTeamId: z.string().uuid().optional(),
  projectId: z.string().uuid().optional(),
  accountId: z.string().uuid().optional(),
  search: z.string().min(1).optional(),
  sortBy: z.enum(['dueDate', 'updatedAt']).optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(500).optional(),
})
