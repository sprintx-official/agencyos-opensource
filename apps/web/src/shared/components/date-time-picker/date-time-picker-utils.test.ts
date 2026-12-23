import { describe, expect, it } from 'vitest'
import { calendarMonthDays, quickReminderDate } from './date-time-picker-utils'

describe('quickReminderDate', () => {
  const now = new Date(2026, 7, 20, 15, 40, 30, 125)

  it('adds twenty minutes without changing seconds', () => {
    expect(quickReminderDate('twenty-minutes', now).getTime()).toBe(now.getTime() + 20 * 60_000)
  })

  it('adds two hours without changing minutes', () => {
    expect(quickReminderDate('two-hours', now).getTime()).toBe(now.getTime() + 2 * 60 * 60_000)
  })

  it('uses 9 AM tomorrow', () => {
    expect(quickReminderDate('tomorrow', now)).toEqual(new Date(2026, 7, 21, 9, 0, 0, 0))
  })

  it('uses 9 AM on the following Monday', () => {
    expect(quickReminderDate('next-week', now)).toEqual(new Date(2026, 7, 24, 9, 0, 0, 0))
  })

  it('moves a Monday to the next Monday', () => {
    const monday = new Date(2026, 7, 24, 10, 0)
    expect(quickReminderDate('next-week', monday)).toEqual(new Date(2026, 7, 31, 9, 0, 0, 0))
  })
})

describe('calendarMonthDays', () => {
  it('returns a Sunday-first six-week grid without mutating the month', () => {
    const month = new Date(2026, 7, 18, 12, 30)
    const originalTime = month.getTime()
    const days = calendarMonthDays(month)

    expect(days).toHaveLength(42)
    expect(days[0]).toEqual(new Date(2026, 6, 26))
    expect(days[41]).toEqual(new Date(2026, 8, 5))
    expect(month.getTime()).toBe(originalTime)
  })
})
