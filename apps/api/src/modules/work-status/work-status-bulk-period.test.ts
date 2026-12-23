import { describe, expect, it } from 'vitest'
import { companyDateString, getBulkBenchPeriod } from './work-status-bulk-period'

describe('getBulkBenchPeriod', () => {
  it('returns the Monday through Sunday containing the anchor date', () => {
    expect(getBulkBenchPeriod('2026-07-29', 'WEEK')).toEqual({
      start: '2026-07-27',
      end: '2026-08-02',
      dates: [
        '2026-07-27',
        '2026-07-28',
        '2026-07-29',
        '2026-07-30',
        '2026-07-31',
        '2026-08-01',
        '2026-08-02',
      ],
    })
  })

  it('returns every day of a leap-year month', () => {
    const period = getBulkBenchPeriod('2028-02-14', 'MONTH')

    expect(period.start).toBe('2028-02-01')
    expect(period.end).toBe('2028-02-29')
    expect(period.dates).toHaveLength(29)
  })
})

describe('companyDateString', () => {
  it('applies the company offset before selecting the calendar date', () => {
    expect(companyDateString(new Date('2026-07-26T20:30:00.000Z'), 300)).toBe('2026-07-27')
  })
})
