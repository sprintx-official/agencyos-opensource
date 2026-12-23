import { describe, expect, it } from 'vitest'
import {
  formatDate,
  formatDuration,
  formatTime,
  formatTimeRange,
  toLocalDatetimeValue,
} from './types'

describe('meeting date and duration formatting', () => {
  it('hides invalid dates instead of rendering Invalid Date labels', () => {
    expect(formatDate('not-a-date')).toBe('')
    expect(formatTime('not-a-date')).toBe('')
    expect(formatTimeRange('not-a-date', '2026-06-16T10:00:00.000Z')).toBe('')
    expect(formatTimeRange('2026-06-16T09:00:00.000Z', 'not-a-date')).toBe('')
  })

  it('hides invalid or non-positive meeting durations', () => {
    expect(formatDuration('not-a-date', '2026-06-16T10:00:00.000Z')).toBe('')
    expect(formatDuration('2026-06-16T09:00:00.000Z', 'not-a-date')).toBe('')
    expect(formatDuration('2026-06-16T10:00:00.000Z', '2026-06-16T09:00:00.000Z')).toBe('')
  })

  it('keeps invalid edit-form datetime values empty', () => {
    expect(toLocalDatetimeValue('not-a-date')).toBe('')
  })
})
