import { z } from 'zod'

export const attendanceLocationSchema = z.enum(['OFFICE', 'REMOTE'])

export const checkInSchema = z
  .object({
    location: attendanceLocationSchema,
  })
  .strict()

export const breakEndSchema = z
  .object({
    location: attendanceLocationSchema,
  })
  .strict()

const timeOrNull = z.string().datetime({ offset: true }).nullable()

export const patchRecordSchema = z
  .object({
    checkedOutAt: z.string().datetime({ offset: true }),
    note: z.string().max(2000).nullable().optional(),
  })
  .strict()

export const patchSegmentSchema = z
  .object({
    location: attendanceLocationSchema.optional(),
    startedAt: z.string().datetime({ offset: true }).optional(),
    endedAt: timeOrNull.optional(),
  })
  .strict()
  .refine((d) => Object.keys(d).length > 0, { message: 'No fields to update' })

export const patchBreakSchema = z
  .object({
    startedAt: z.string().datetime({ offset: true }).optional(),
    endedAt: timeOrNull.optional(),
  })
  .strict()
  .refine((d) => Object.keys(d).length > 0, { message: 'No fields to update' })

const isoDateRe = /^\d{4}-\d{2}-\d{2}$/
const isoMonthRe = /^\d{4}-\d{2}$/

export const dailyQuerySchema = z.object({ date: z.string().regex(isoDateRe) })
export const weeklyQuerySchema = z.object({ weekStart: z.string().regex(isoDateRe) })
export const monthlyQuerySchema = z.object({ month: z.string().regex(isoMonthRe) })
export const teamMonthlyQuerySchema = monthlyQuerySchema.extend({
  userId: z.string().uuid().optional(),
})

export const leaveReasonSchema = z.enum(['SICK', 'CASUAL', 'ANNUAL', 'OTHER'])

export const markLeaveSchema = z
  .object({
    userId: z.string().uuid(),
    date: z.string().regex(isoDateRe),
    reason: leaveReasonSchema,
    note: z.string().max(500).optional().nullable(),
  })
  .strict()

export const createAttendanceSchema = z
  .object({
    userId: z.string().uuid(),
    date: z.string().regex(isoDateRe),
    checkedInAt: z.string().datetime({ offset: true }),
    checkedOutAt: z.string().datetime({ offset: true }).nullable().optional(),
    location: attendanceLocationSchema,
  })
  .strict()

export const createBreakSchema = z
  .object({
    startedAt: z.string().datetime({ offset: true }),
    endedAt: z.string().datetime({ offset: true }),
  })
  .strict()
