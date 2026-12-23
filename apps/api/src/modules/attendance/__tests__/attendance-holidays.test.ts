import { describe, expect, it } from 'vitest'
import { buildMonthlyAttendance } from '../attendance.monthly'
import { buildYearlyAttendance } from '../attendance-yearly'
const shift = { startTime: '09:00', endTime: '18:00', workingDays: [1, 2, 3, 4, 5] }
const holidays = [
  { date: '2026-11-02', name: 'Company tour', days: 1 as const },
  { date: '2026-11-03', name: 'Recovery morning', days: 0.5 as const },
]
describe('holiday attendance allowances', () => {
  it('removes full-day absence and leaves half a day required on a half holiday', () => {
    const result = buildMonthlyAttendance({
      month: '2026-11',
      today: '2026-11-04',
      shift,
      records: [],
      holidays,
    })
    expect(result.summary.absent).toBe(0.5)
    expect(result.summary.scheduledWorkdays).toBe(19.5)
    expect(result.summary.holidays).toBe(1.5)
    expect(result.heatmap[1]).toMatchObject({
      state: 'HOLIDAY',
      holiday: { name: 'Company tour', days: 1 },
    })
    expect(result.heatmap[2].state).toBe('HALF_HOLIDAY')
    expect(result.summary.leaves.total).toBe(0)
  })
  it('never grants extra holiday credit on an off day or infers future absence', () => {
    const result = buildMonthlyAttendance({
      month: '2026-11',
      today: '2026-11-01',
      shift,
      records: [],
      holidays: [...holidays, { date: '2026-11-07', name: 'Off day', days: 1 }],
    })
    expect(result.summary.absent).toBe(0)
    expect(result.summary.holidays).toBe(1.5)
  })
  it('includes holiday totals in the yearly view without consuming employee leave', () => {
    const result = buildYearlyAttendance({
      year: 2026,
      today: '2026-11-04',
      joiningDate: '2026-11-01',
      shift,
      records: [],
      leaves: [],
      holidays,
    })
    expect(result.summary).toMatchObject({ holidays: 1.5, totalLeave: 0, absent: 0.5 })
    expect(result.months[10].days[1].holiday?.name).toBe('Company tour')
  })
  it('does not expose other holiday recipients in calendar day details', () => {
    const grants = [{ ...holidays[0], userIds: ['private-user-id'] }]
    const result = buildMonthlyAttendance({
      month: '2026-11',
      today: '2026-11-04',
      shift,
      records: [],
      holidays: grants,
    })
    expect(result.heatmap[1].holiday).toEqual({ name: 'Company tour', days: 1 })
  })
})
