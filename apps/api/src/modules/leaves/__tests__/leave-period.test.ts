import { describe, expect, it } from 'vitest'
import { anniversaryPeriod, daysInPeriod } from '../leave-period'

const date = (value: string) => new Date(value)

describe('employment anniversary periods', () => {
  it('keeps January in the same period and opens the next period on the anniversary', () => {
    const joined = date('2024-08-19')
    const period = { start: date('2025-08-19'), end: date('2026-08-19') }
    expect(anniversaryPeriod(joined, date('2026-01-01'))).toEqual(period)
    expect(anniversaryPeriod(joined, date('2026-08-18'))).toEqual(period)
    expect(anniversaryPeriod(joined, date('2026-08-19')).start).toEqual(period.end)
  })

  it('starts on the joining date and has no period before employment', () => {
    const joined = date('2026-08-19')
    expect(anniversaryPeriod(joined, joined).start).toEqual(joined)
    expect(() => anniversaryPeriod(joined, date('2026-08-18'))).toThrow()
  })

  it('uses February 28 in non-leap years and returns to February 29 in leap years', () => {
    const joined = date('2024-02-29')
    expect(anniversaryPeriod(joined, date('2025-02-28')).start).toEqual(date('2025-02-28'))
    expect(anniversaryPeriod(joined, date('2028-02-28')).end).toEqual(date('2028-02-29'))
  })

  it('counts only the days inside a period for an existing request spanning its end', () => {
    const period = anniversaryPeriod(date('2024-08-19'), date('2026-08-17'))
    expect(
      daysInPeriod(
        {
          startDate: date('2026-08-18'),
          endDate: date('2026-08-20'),
          totalDays: 3,
        },
        period,
      ),
    ).toBe(1)
    expect(
      daysInPeriod(
        {
          startDate: date('2026-08-18'),
          endDate: date('2026-08-18'),
          totalDays: 0.5,
        },
        period,
      ),
    ).toBe(0.5)
  })
})
