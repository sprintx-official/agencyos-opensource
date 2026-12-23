import { describe, expect, it } from 'vitest'
import {
  DEFAULT_POLICY,
  policyUpdateSchema,
  resolvePolicy,
  zonedParts,
  type PolicyKey,
} from './policy'
import { createShiftSchema } from './shift'

describe('company rule defaults', () => {
  it('match the values that were hardcoded before', () => {
    expect(DEFAULT_POLICY).toEqual({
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
    })
  })

  it('keeps Asia/Karachi on the old fixed UTC+5 day boundary', () => {
    expect(zonedParts(new Date('2026-07-26T18:59:00Z'), 'Asia/Karachi').date).toBe('2026-07-26')
    expect(zonedParts(new Date('2026-07-26T19:00:00Z'), 'Asia/Karachi')).toMatchObject({
      date: '2026-07-27',
      time: '00:00',
      isoWeekday: 1,
    })
  })

  it('leaves a new shift following the company grace period', () => {
    const shift = createShiftSchema.parse({ name: 'Day', startTime: '09:00', endTime: '18:00' })
    expect(shift.graceMinutes).toBeNull()
  })
})

const invalid: [PolicyKey, unknown][] = [
  ['timezone', 'Mars/Olympus'],
  ['workingDays', []],
  ['workingDays', [1, 1]],
  ['workingDays', [8]],
  ['standardHoursPerDay', 0],
  ['defaultShiftStart', '9am'],
  ['defaultShiftEnd', '24:00'],
  ['defaultGraceMinutes', 121],
  ['defaultGraceMinutes', 1.5],
  ['checkoutReminderHours', 24],
  ['leaveYearBasis', 'FISCAL'],
  ['enabledLeaveTypes', []],
  ['enabledLeaveTypes', ['PARENTAL']],
  ['sickLeaveQuotaDays', -1],
  ['casualLeaveQuotaDays', 0.1],
  ['annualLeaveQuotaDays', 366],
  ['otherLeaveQuotaDays', Number.NaN],
  ['shortLeaveMonthlyLimit', -1],
  ['shortLeaveMaxMinutes', 14],
  ['halfDaySplitTime', 'noon'],
  ['managerEndorsement', 'yes'],
  ['meetingReminderMinutes', 0],
  ['meetingEarlyJoinMinutes', 121],
  ['taskDueReminderHours', 0],
  ['blockerDueReminderHours', 169],
]

describe('policyUpdateSchema', () => {
  it.each(invalid)('rejects %s = %j', (key, value) => {
    expect(policyUpdateSchema.safeParse({ changes: { [key]: value } }).success).toBe(false)
  })

  it('rejects unknown rules, so limits such as token lifetimes cannot be slipped in', () => {
    expect(policyUpdateSchema.safeParse({ changes: { jwtExpiry: '1d' } }).success).toBe(false)
  })
})

describe('resolvePolicy', () => {
  const versions = [
    { effectiveFrom: '2026-03-01', changes: { defaultGraceMinutes: 10 } },
    { effectiveFrom: '2026-06-01', changes: { shortLeaveMonthlyLimit: 1 } },
  ]

  it('applies only the changes in force on the date', () => {
    expect(resolvePolicy(DEFAULT_POLICY, versions, '2026-02-28')).toEqual(DEFAULT_POLICY)
    expect(resolvePolicy(DEFAULT_POLICY, versions, '2026-03-01').defaultGraceMinutes).toBe(10)
    expect(resolvePolicy(DEFAULT_POLICY, versions, '2026-05-31').shortLeaveMonthlyLimit).toBe(3)
    expect(resolvePolicy(DEFAULT_POLICY, versions, '2026-06-01')).toMatchObject({
      defaultGraceMinutes: 10,
      shortLeaveMonthlyLimit: 1,
    })
  })
})
