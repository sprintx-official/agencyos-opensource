import { z } from 'zod'

const isoDateRe = /^\d{4}-\d{2}-\d{2}$/
const hhmmRe = /^([01]\d|2[0-3]):([0-5]\d)$/

export const leaveTypeSchema = z.enum(['SICK', 'CASUAL', 'ANNUAL', 'OTHER'])
export const leaveKindSchema = z.enum(['FULL_DAY', 'HALF_DAY', 'SHORT'])
export const leaveHalfSchema = z.enum(['FIRST', 'SECOND'])

export const applyLeaveSchema = z
  .object({
    type: leaveTypeSchema.optional(),
    kind: leaveKindSchema,
    half: leaveHalfSchema.optional(),
    startDate: z.string().regex(isoDateRe),
    endDate: z.string().regex(isoDateRe),
    shortStart: z.string().regex(hhmmRe).optional(),
    shortEnd: z.string().regex(hhmmRe).optional(),
    reason: z.string().min(1).max(500),
  })
  .strict()
  .superRefine((d, ctx) => {
    if (d.kind === 'FULL_DAY') {
      if (d.type === undefined) {
        ctx.addIssue({ code: 'custom', message: 'FULL_DAY requires a leave type' })
      }
      if (d.half !== undefined || d.shortStart !== undefined || d.shortEnd !== undefined) {
        ctx.addIssue({ code: 'custom', message: 'FULL_DAY must not include half/short fields' })
      }
    } else if (d.kind === 'HALF_DAY') {
      if (d.startDate !== d.endDate) {
        ctx.addIssue({ code: 'custom', message: 'HALF_DAY must be a single date' })
      }
      if (d.half === undefined) {
        ctx.addIssue({ code: 'custom', message: 'HALF_DAY requires `half`' })
      }
      if (d.shortStart !== undefined || d.shortEnd !== undefined) {
        ctx.addIssue({ code: 'custom', message: 'HALF_DAY must not include short fields' })
      }
    } else if (d.kind === 'SHORT') {
      if (d.startDate !== d.endDate) {
        ctx.addIssue({ code: 'custom', message: 'SHORT must be a single date' })
      }
      if (d.half !== undefined) {
        ctx.addIssue({ code: 'custom', message: 'SHORT must not include `half`' })
      }
      if (d.shortStart === undefined || d.shortEnd === undefined) {
        ctx.addIssue({ code: 'custom', message: 'SHORT requires shortStart and shortEnd' })
      }
      if (d.shortStart !== undefined && d.shortEnd !== undefined) {
        const [sh, sm] = d.shortStart.split(':').map(Number)
        const [eh, em] = d.shortEnd.split(':').map(Number)
        const startMin = sh * 60 + sm
        const endMin = eh * 60 + em
        const durMin = endMin - startMin
        if (durMin <= 0) {
          ctx.addIssue({ code: 'custom', message: 'SHORT shortEnd must be after shortStart' })
        }
        if (durMin > 120) {
          ctx.addIssue({ code: 'custom', message: 'SHORT leave cannot exceed 2 hours' })
        }
      }
    }
  })

export const adminApprovedLeaveSchema = applyLeaveSchema.safeExtend({
  userId: z.string().uuid(),
  type: leaveTypeSchema,
})

export const approveLeaveSchema = z
  .object({
    type: leaveTypeSchema.optional(),
    decisionNote: z.string().max(500).optional(),
  })
  .strict()

export const rejectLeaveSchema = z
  .object({
    decisionNote: z.string().min(1).max(500),
  })
  .strict()

export const upsertAllocationSchema = z
  .object({
    userId: z.string().uuid(),
    year: z.number().int().gte(2020).lte(2100),
    type: leaveTypeSchema,
    totalDays: z.number().gte(0).lte(365),
    used: z.number().gte(0).lte(365).nullable().optional(),
    note: z.string().max(500).nullable().optional(),
  })
  .strict()

export const yearQuerySchema = z.object({
  year: z.coerce.number().int().gte(2020).lte(2100),
})

export const requestsListQuerySchema = z.object({
  status: z.enum(['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED']).optional(),
  userId: z.string().uuid().optional(),
  type: leaveTypeSchema.optional(),
  from: z.string().regex(isoDateRe).optional(),
  to: z.string().regex(isoDateRe).optional(),
})

export const requestsStatusQuerySchema = requestsListQuerySchema.pick({ status: true })

export const createLeaveDeductionSchema = z
  .object({
    userId: z.string().uuid(),
    type: leaveTypeSchema,
    days: z.number().gt(0).lte(30).multipleOf(0.25),
    date: z.string().regex(isoDateRe),
    reason: z.string().trim().min(1).max(500),
  })
  .strict()

export const leaveDeductionsQuerySchema = z.object({
  userId: z.string().uuid().optional(),
})
