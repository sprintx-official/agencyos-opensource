import { z } from 'zod'

export const workStatusDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`)
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  }, 'Invalid calendar date')

export const benchReasonSchema = z.enum([
  'NO_ASSIGNED_WORK',
  'WAITING_FOR_FEEDBACK',
  'BLOCKED',
  'TRAINING',
  'INTERNAL_SUPPORT',
  'OTHER',
])

export const declareBenchSchema = z.object({
  date: workStatusDateSchema,
  hours: z
    .number()
    .min(1 / 60)
    .max(24)
    .transform((v) => Math.round(v * 100) / 100),
  reason: benchReasonSchema,
  note: z.string().max(1000).optional().or(z.literal('')),
})

export const addBenchForMemberSchema = declareBenchSchema.extend({
  userId: z.string().uuid(),
})

export const reviewWorkRequestSchema = z.object({
  decision: z.enum(['approve', 'reject']),
  note: z.string().max(1000).optional().or(z.literal('')),
})

export const overrideWorkDaySchema = z.object({
  reason: z.string().min(3).max(1000),
})

const bulkBenchBaseShape = {
  action: z.enum(['DECLARE_SELF', 'ADD', 'APPROVE']),
  period: z.enum(['WEEK', 'MONTH']),
  anchorDate: workStatusDateSchema,
  teamId: z.uuid().optional(),
  scope: z.enum(['SELF', 'MEMBER', 'TEAM']),
  userId: z.uuid().optional(),
  reason: benchReasonSchema.optional(),
  note: z.string().max(1000).optional().or(z.literal('')),
}

type BulkBenchBase = z.infer<z.ZodObject<typeof bulkBenchBaseShape>>

function validateBulkBenchBase(value: BulkBenchBase, ctx: z.RefinementCtx) {
  if (value.action === 'DECLARE_SELF') {
    if (value.scope !== 'SELF') {
      ctx.addIssue({ code: 'custom', path: ['scope'], message: 'Self declaration required' })
    }
    if (value.teamId || value.userId) {
      ctx.addIssue({ code: 'custom', path: ['teamId'], message: 'Self declaration has no target' })
    }
  } else {
    if (value.scope === 'SELF') {
      ctx.addIssue({ code: 'custom', path: ['scope'], message: 'Select a member or team' })
    }
    if (!value.teamId) {
      ctx.addIssue({ code: 'custom', path: ['teamId'], message: 'Team is required' })
    }
    if (value.scope === 'MEMBER' && !value.userId) {
      ctx.addIssue({ code: 'custom', path: ['userId'], message: 'Member is required' })
    }
    if (value.scope === 'TEAM' && value.userId) {
      ctx.addIssue({ code: 'custom', path: ['userId'], message: 'Team scope has no member' })
    }
  }
  if (value.action !== 'APPROVE' && !value.reason) {
    ctx.addIssue({ code: 'custom', path: ['reason'], message: 'Reason is required' })
  }
}

export const bulkBenchPreviewSchema = z
  .object(bulkBenchBaseShape)
  .superRefine(validateBulkBenchBase)

const bulkBenchDailyRowSchema = z
  .object({
    userId: z.uuid(),
    date: workStatusDateSchema,
    hours: z
      .number()
      .min(1 / 60)
      .max(24)
      .transform((v) => Math.round(v * 100) / 100),
  })
  .strict()

const bulkBenchRequestRowSchema = z.object({ requestId: z.uuid() }).strict()

export const bulkBenchConfirmSchema = z
  .object({
    ...bulkBenchBaseShape,
    rows: z
      .array(z.union([bulkBenchDailyRowSchema, bulkBenchRequestRowSchema]))
      .min(1)
      .max(1000),
  })
  .superRefine((value, ctx) => {
    validateBulkBenchBase(value, ctx)
    const approval = value.action === 'APPROVE'
    const keys = new Set<string>()
    value.rows.forEach((row, index) => {
      const correct = approval ? 'requestId' in row : 'userId' in row
      if (!correct) {
        ctx.addIssue({ code: 'custom', path: ['rows', index], message: 'Row type is invalid' })
        return
      }
      const key = 'requestId' in row ? row.requestId : `${row.userId}:${row.date}`
      if (keys.has(key)) {
        ctx.addIssue({ code: 'custom', path: ['rows', index], message: 'Duplicate row' })
      }
      keys.add(key)
    })
  })

export type DeclareBenchInput = z.infer<typeof declareBenchSchema>
export type AddBenchForMemberInput = z.infer<typeof addBenchForMemberSchema>
export type ReviewWorkRequestInput = z.infer<typeof reviewWorkRequestSchema>
export type OverrideWorkDayInput = z.infer<typeof overrideWorkDaySchema>
export type BulkBenchPreviewInput = z.infer<typeof bulkBenchPreviewSchema>
export type BulkBenchConfirmInput = z.infer<typeof bulkBenchConfirmSchema>
