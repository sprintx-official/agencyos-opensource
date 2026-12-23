import { LEAVE_TYPE_LABELS } from '@agencyos/types'
import { policyUpdateSchema, type Policy, type PolicyKey } from '@agencyos/validation'

type FieldKind = 'number' | 'time' | 'text' | 'basis' | 'toggle' | 'days' | 'leaveTypes'

interface RuleField {
  key: PolicyKey
  label: string
  hint: string
  kind: FieldKind
  unit?: string
}

export const RULE_GROUPS: { title: string; fields: RuleField[] }[] = [
  {
    title: 'Working time',
    fields: [
      {
        key: 'timezone',
        label: 'Company time zone',
        hint: 'Decides which calendar day a check-in belongs to.',
        kind: 'text',
      },
      {
        key: 'workingDays',
        label: 'Working days',
        hint: 'For people without a shift, attendance totals and team capacity.',
        kind: 'days',
      },
      {
        key: 'standardHoursPerDay',
        label: 'Standard hours per day',
        hint: 'Expected hours without a shift, and capacity per person.',
        kind: 'number',
        unit: 'hours',
      },
      {
        key: 'defaultShiftStart',
        label: 'Default shift start',
        hint: 'Prefilled for new shifts and attendance entries.',
        kind: 'time',
      },
      {
        key: 'defaultShiftEnd',
        label: 'Default shift end',
        hint: 'Prefilled for new shifts.',
        kind: 'time',
      },
      {
        key: 'defaultGraceMinutes',
        label: 'Late grace period',
        hint: 'For shifts that do not set their own.',
        kind: 'number',
        unit: 'minutes',
      },
      {
        key: 'checkoutReminderHours',
        label: 'Check-out reminder after',
        hint: 'Hours after check-in before a reminder is sent.',
        kind: 'number',
        unit: 'hours',
      },
    ],
  },
  {
    title: 'Leave',
    fields: [
      {
        key: 'enabledLeaveTypes',
        label: 'Available leave types',
        hint: 'Types people and HR can book.',
        kind: 'leaveTypes',
      },
      ...(['sick', 'casual', 'annual', 'other'] as const).map((type) => ({
        key: `${type}LeaveQuotaDays` as const,
        label: `${LEAVE_TYPE_LABELS[type.toUpperCase() as keyof typeof LEAVE_TYPE_LABELS]} leave per year`,
        hint: 'Used when HR has not set the person’s own allocation.',
        kind: 'number' as const,
        unit: 'days',
      })),
      {
        key: 'leaveYearBasis',
        label: 'Leave year',
        hint: 'When balances start again.',
        kind: 'basis',
      },
      {
        key: 'shortLeaveMonthlyLimit',
        label: 'Short leaves per month',
        hint: 'Further requests become half days.',
        kind: 'number',
      },
      {
        key: 'shortLeaveMaxMinutes',
        label: 'Longest short leave',
        hint: 'Anything longer must be a half or full day.',
        kind: 'number',
        unit: 'minutes',
      },
      {
        key: 'halfDaySplitTime',
        label: 'Second half starts at',
        hint: 'Places a converted short leave in the first or second half.',
        kind: 'time',
      },
      {
        key: 'managerEndorsement',
        label: 'Manager approval step',
        hint: 'The reporting manager sees a request before HR decides.',
        kind: 'toggle',
      },
    ],
  },
  {
    title: 'Reminders and meetings',
    fields: [
      {
        key: 'meetingReminderMinutes',
        label: 'Meeting reminder',
        hint: 'Sent this long before a meeting starts.',
        kind: 'number',
        unit: 'minutes before',
      },
      {
        key: 'meetingEarlyJoinMinutes',
        label: 'Early join window',
        hint: 'How early a scheduled huddle can be joined.',
        kind: 'number',
        unit: 'minutes before',
      },
      {
        key: 'taskDueReminderHours',
        label: 'Task due reminder',
        hint: 'Sent when a task is due within this time.',
        kind: 'number',
        unit: 'hours before',
      },
      {
        key: 'blockerDueReminderHours',
        label: 'Blocker due reminder',
        hint: 'Sent when a blocker is due within this time.',
        kind: 'number',
        unit: 'hours before',
      },
    ],
  },
]

export const RULE_LABELS = Object.fromEntries(
  RULE_GROUPS.flatMap((group) => group.fields.map((field) => [field.key, field.label])),
) as Record<PolicyKey, string>

// Number inputs hold text while being edited, so an empty box stays empty.
export type Draft = Partial<Record<PolicyKey, Policy[PolicyKey] | string>>

const numberKeys = new Set(
  RULE_GROUPS.flatMap((group) => group.fields)
    .filter((field) => field.kind === 'number')
    .map((field) => field.key),
)

function parsed(key: PolicyKey, value: unknown): unknown {
  if (!numberKeys.has(key) || typeof value !== 'string') return value
  return value.trim() === '' ? Number.NaN : Number(value)
}

export const comparable = (value: unknown) =>
  JSON.stringify(Array.isArray(value) ? [...value].sort() : value)

export function reviewDraft(draft: Draft, current: Policy) {
  const changes: Record<string, unknown> = {}
  const errors: Partial<Record<PolicyKey, string>> = {}
  for (const key of Object.keys(draft) as PolicyKey[]) {
    const value = parsed(key, draft[key])
    if (comparable(value) === comparable(current[key])) continue
    changes[key] = value
    const result = policyUpdateSchema.shape.changes.safeParse({ [key]: value })
    if (!result.success) errors[key] = result.error.issues[0]?.message
  }
  const merged = { ...current, ...changes } as Policy
  if (!errors.defaultShiftEnd && merged.defaultShiftEnd <= merged.defaultShiftStart) {
    errors.defaultShiftEnd = 'The default shift must end after it starts'
  }
  return { changes: changes as Partial<Policy>, errors }
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

export const WEEKDAY_OPTIONS = WEEKDAYS.map((label, index) => ({ value: index + 1, label }))

export const BASIS_OPTIONS = [
  { value: 'CALENDAR', label: 'Calendar year (January to December)' },
  { value: 'ANNIVERSARY', label: 'Each person’s joining anniversary' },
] as const

export function formatRuleValue(key: string, value: unknown): string {
  if (key === 'workingDays' && Array.isArray(value)) {
    return value.map((day) => WEEKDAYS[Number(day) - 1]).join(', ')
  }
  if (key === 'enabledLeaveTypes' && Array.isArray(value)) {
    return value.map((type) => LEAVE_TYPE_LABELS[type as keyof typeof LEAVE_TYPE_LABELS]).join(', ')
  }
  if (typeof value === 'boolean') return value ? 'On' : 'Off'
  return BASIS_OPTIONS.find((option) => option.value === value)?.label ?? String(value)
}
