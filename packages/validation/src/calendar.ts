import { z } from 'zod'

const calendarEventTypeEnum = z.enum(['REMINDER', 'TIME_BLOCK'])

export const createCalendarEventSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  startTime: z.string().min(1, 'Start time is required'),
  endTime: z.string().min(1, 'End time is required'),
  isAllDay: z.boolean().optional(),
  type: calendarEventTypeEnum,
  description: z.string().optional().or(z.literal('')),
  assigneeIds: z.array(z.string()).optional(),
})

export const updateCalendarEventSchema = z.object({
  title: z.string().min(1).optional(),
  startTime: z.string().optional(),
  endTime: z.string().optional(),
  isAllDay: z.boolean().optional(),
  type: calendarEventTypeEnum.optional(),
  description: z.string().optional().nullable().or(z.literal('')),
  assigneeIds: z.array(z.string()).optional(),
})

export const createMessageReminderSchema = z.object({
  messageId: z.string().min(1, 'Message is required'),
  remindAt: z
    .string()
    .min(1, 'Reminder time is required')
    .refine((value) => !Number.isNaN(Date.parse(value)), 'Reminder time is invalid'),
  assigneeIds: z.array(z.string().min(1)).min(1, 'Select at least one assignee'),
})

export const timelineQuerySchema = z.object({
  start: z
    .string()
    .min(1, 'Start date is required')
    .refine((s) => !isNaN(Date.parse(s)), 'Invalid date format'),
  end: z
    .string()
    .min(1, 'End date is required')
    .refine((s) => !isNaN(Date.parse(s)), 'Invalid date format'),
  sources: z.string().optional(),
  projectId: z.string().min(1).optional(),
  assignedTo: z.enum(['me', 'all']).optional().default('me'),
  showCompleted: z
    .string()
    .optional()
    .default('true')
    .transform((v) => v === 'true'),
})

export const availabilityQuerySchema = z.object({
  userIds: z
    .string()
    .min(1, 'At least one user is required')
    .transform((value) =>
      value
        .split(',')
        .map((id) => id.trim())
        .filter(Boolean),
    )
    .refine((ids) => ids.length > 0 && ids.length <= 10, 'Between 1 and 10 users are allowed'),
  start: z
    .string()
    .min(1, 'Start date is required')
    .refine((s) => !isNaN(Date.parse(s)), 'Invalid date format'),
  end: z
    .string()
    .min(1, 'End date is required')
    .refine((s) => !isNaN(Date.parse(s)), 'Invalid date format'),
})
