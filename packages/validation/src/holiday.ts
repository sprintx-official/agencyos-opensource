import { z } from 'zod'

const holidayDays = z.union([z.literal(0.5), z.literal(1)])
const holidayUsers = z
  .array(z.string().uuid())
  .max(1000)
  .refine((ids) => new Set(ids).size === ids.length, { message: 'Choose each employee only once' })
const holidayFields = {
  name: z.string().trim().min(2).max(100),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .refine(
      (value) =>
        !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value,
      { message: 'Choose a valid calendar date' },
    ),
}
export const createHolidaySchema = z
  .object({
    ...holidayFields,
    days: holidayDays.default(1),
    userIds: holidayUsers.default([]),
  })
  .strict()
export const updateHolidaySchema = z
  .object({
    ...holidayFields,
    days: holidayDays.optional(),
    userIds: holidayUsers.optional(),
  })
  .strict()
