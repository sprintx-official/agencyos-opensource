import { z } from 'zod'
import { leaveTypeSchema } from './leaves'

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/

function isTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value })
    return true
  } catch {
    return false
  }
}

const whole = (min: number, max: number) => {
  const message = `Enter a whole number from ${min} to ${max}`
  return z.number(message).int(message).min(min, message).max(max, message)
}

const quota = () => {
  const message = 'Enter days from 0 to 365, in steps of 0.25'
  return z.number(message).min(0, message).max(365, message).multipleOf(0.25, message)
}

const clock = z.string().regex(HHMM, 'Enter a time as HH:mm')

const policyShape = {
  timezone: z.string().max(64).refine(isTimeZone, 'Enter a time zone such as Asia/Karachi'),
  workingDays: z
    .array(z.number().int().min(1).max(7))
    .min(1, 'Select at least one working day')
    .max(7)
    .refine((days) => new Set(days).size === days.length, 'Working days must not repeat'),
  standardHoursPerDay: whole(1, 24),
  defaultShiftStart: clock,
  defaultShiftEnd: clock,
  defaultGraceMinutes: whole(0, 120),
  checkoutReminderHours: whole(1, 23),
  leaveYearBasis: z.enum(['CALENDAR', 'ANNIVERSARY']),
  enabledLeaveTypes: z
    .array(leaveTypeSchema)
    .min(1, 'Keep at least one leave type available')
    .refine((types) => new Set(types).size === types.length, 'Leave types must not repeat'),
  sickLeaveQuotaDays: quota(),
  casualLeaveQuotaDays: quota(),
  annualLeaveQuotaDays: quota(),
  otherLeaveQuotaDays: quota(),
  shortLeaveMonthlyLimit: whole(0, 31),
  shortLeaveMaxMinutes: whole(15, 480),
  halfDaySplitTime: clock,
  managerEndorsement: z.boolean(),
  meetingReminderMinutes: whole(1, 120),
  meetingEarlyJoinMinutes: whole(0, 120),
  taskDueReminderHours: whole(1, 168),
  blockerDueReminderHours: whole(1, 168),
}

const policySchema = z.object(policyShape).strict()

export type Policy = z.infer<typeof policySchema>
export type PolicyKey = keyof Policy

export const POLICY_KEYS = Object.keys(policyShape) as PolicyKey[]

export const DEFAULT_POLICY: Readonly<Policy> = {
  timezone: 'Asia/Karachi',
  workingDays: [1, 2, 3, 4, 5],
  standardHoursPerDay: 8,
  defaultShiftStart: '09:00',
  defaultShiftEnd: '18:00',
  defaultGraceMinutes: 20,
  checkoutReminderHours: 8,
  leaveYearBasis: 'CALENDAR',
  enabledLeaveTypes: ['SICK', 'CASUAL', 'ANNUAL', 'OTHER'],
  sickLeaveQuotaDays: 0,
  casualLeaveQuotaDays: 0,
  annualLeaveQuotaDays: 0,
  otherLeaveQuotaDays: 0,
  shortLeaveMonthlyLimit: 3,
  shortLeaveMaxMinutes: 120,
  halfDaySplitTime: '12:00',
  managerEndorsement: true,
  meetingReminderMinutes: 15,
  meetingEarlyJoinMinutes: 15,
  taskDueReminderHours: 24,
  blockerDueReminderHours: 24,
}

export const policyUpdateSchema = z
  .object({
    changes: policySchema.partial().strict(),
    effectiveFrom: z.iso.date('Enter a date').optional(),
  })
  .strict()

export type PolicyUpdateInput = z.infer<typeof policyUpdateSchema>

export interface PolicyVersion {
  effectiveFrom: string
  changes: Partial<Policy>
}

const zoneFormats = new Map<string, Intl.DateTimeFormat>()

/** Calendar date, "HH:mm" clock and ISO weekday (1 = Monday) of an instant in a time zone. */
export function zonedParts(at: Date, timeZone: string) {
  let format = zoneFormats.get(timeZone)
  if (!format) {
    format = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
    zoneFormats.set(timeZone, format)
  }
  const part: Record<string, string> = {}
  for (const { type, value } of format.formatToParts(at)) part[type] = value
  const date = `${part.year}-${part.month}-${part.day}`
  return {
    date,
    time: `${part.hour}:${part.minute}`,
    minutes: Number(part.hour) * 60 + Number(part.minute),
    isoWeekday: isoWeekdayOf(date),
  }
}

/** ISO weekday (1 = Monday .. 7 = Sunday) of a YYYY-MM-DD date. */
export function isoWeekdayOf(date: string): number {
  return new Date(`${date}T00:00:00.000Z`).getUTCDay() || 7
}

/**
 * Folds versions (oldest effective date first, then creation order) over the base policy.
 * With `date`, only changes effective on or before it apply.
 */
export function resolvePolicy(base: Policy, versions: PolicyVersion[], date: string): Policy {
  return versions.reduce<Policy>(
    (policy, version) =>
      version.effectiveFrom <= date ? { ...policy, ...version.changes } : policy,
    base,
  )
}
