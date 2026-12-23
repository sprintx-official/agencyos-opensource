import { z } from 'zod'

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/

const baseShiftFields = {
  name: z.string().trim().min(1).max(60),
  startTime: z.string().regex(HHMM, 'Expected HH:mm'),
  endTime: z.string().regex(HHMM, 'Expected HH:mm'),
  graceMinutes: z.number().int().min(0).max(120),
  workingDays: z
    .array(z.number().int().min(1).max(7))
    .nonempty()
    .refine((days) => new Set(days).size === days.length, 'workingDays must be unique'),
  isActive: z.boolean(),
}

const orderRule = (data: { startTime: string; endTime: string }) => data.endTime > data.startTime

export const createShiftSchema = z
  .object({
    name: baseShiftFields.name,
    startTime: baseShiftFields.startTime,
    endTime: baseShiftFields.endTime,
    graceMinutes: baseShiftFields.graceMinutes.default(20),
    workingDays: baseShiftFields.workingDays.default([1, 2, 3, 4, 5]),
    isActive: baseShiftFields.isActive.default(true),
  })
  .refine(orderRule, { path: ['endTime'], message: 'endTime must be after startTime' })

export const updateShiftSchema = z
  .object({
    name: baseShiftFields.name.optional(),
    startTime: baseShiftFields.startTime.optional(),
    endTime: baseShiftFields.endTime.optional(),
    graceMinutes: baseShiftFields.graceMinutes.optional(),
    workingDays: baseShiftFields.workingDays.optional(),
    isActive: baseShiftFields.isActive.optional(),
  })
  .refine(
    (data) => {
      if (data.startTime == null || data.endTime == null) return true
      return data.endTime > data.startTime
    },
    { path: ['endTime'], message: 'endTime must be after startTime' },
  )

export const assignShiftSchema = z.object({
  shiftId: z.string().uuid().nullable(),
})

export const bulkAssignShiftSchema = z.object({
  userIds: z.array(z.string().uuid()).nonempty(),
  shiftId: z.string().uuid().nullable(),
})

export type CreateShiftInput = z.infer<typeof createShiftSchema>
export type UpdateShiftInput = z.infer<typeof updateShiftSchema>
