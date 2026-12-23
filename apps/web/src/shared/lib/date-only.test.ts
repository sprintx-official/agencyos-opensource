import { describe, expect, it } from 'vitest'
import { addDaysDateOnly, formatDateOnly, toDateOnly, todayDateOnly } from './date-only'

describe('date-only helpers', () => {
  it('keeps the calendar day from a UTC-midnight timestamp', () => {
    expect(toDateOnly('2026-10-06T00:00:00.000Z')).toBe('2026-10-06')
    expect(toDateOnly('2026-10-06')).toBe('2026-10-06')
  })

  it('returns an empty string for missing or invalid values', () => {
    expect(toDateOnly(null)).toBe('')
    expect(toDateOnly(undefined)).toBe('')
    expect(toDateOnly('not-a-date')).toBe('')
  })

  it('builds today from the local calendar day', () => {
    expect(todayDateOnly(new Date(2026, 9, 6, 1, 0, 0))).toBe('2026-10-06')
    expect(todayDateOnly(new Date(2026, 9, 6, 23, 59, 0))).toBe('2026-10-06')
  })

  it('shifts days with UTC arithmetic across month and year boundaries', () => {
    expect(addDaysDateOnly('2026-10-31', 1)).toBe('2026-11-01')
    expect(addDaysDateOnly('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDaysDateOnly('2026-03-01', -1)).toBe('2026-02-28')
    expect(addDaysDateOnly('2026-01-01', 7)).toBe('2026-01-08')
  })

  it('formats the day in UTC regardless of the host timezone', () => {
    expect(formatDateOnly('2026-10-06T00:00:00.000Z')).toBe('Oct 6')
  })
})
