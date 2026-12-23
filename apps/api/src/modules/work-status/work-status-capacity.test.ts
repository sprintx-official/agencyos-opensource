import { describe, expect, it } from 'vitest'
import { formatBenchDuration } from './work-status-capacity'

describe('formatBenchDuration', () => {
  it('renders remaining decimal hours as an exact hour-and-minute duration', () => {
    expect(formatBenchDuration(4.27)).toBe('4h 16m')
    expect(formatBenchDuration(0.5)).toBe('30m')
    expect(formatBenchDuration(8)).toBe('8h')
  })
})
