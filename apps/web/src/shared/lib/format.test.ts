import { describe, expect, it } from 'vitest'
import { formatHoursDuration } from './format'

describe('formatHoursDuration', () => {
  it('renders decimal hours as HH:mm', () => {
    expect(formatHoursDuration(0.8)).toBe('00:48')
    expect(formatHoursDuration(1.5)).toBe('01:30')
    expect(formatHoursDuration(50)).toBe('50:00')
  })

  it('rounds to the nearest minute', () => {
    expect(formatHoursDuration(1.016)).toBe('01:01')
    expect(formatHoursDuration(1.999)).toBe('02:00')
  })
})
