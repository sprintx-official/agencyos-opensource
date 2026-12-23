import { describe, expect, it } from 'vitest'
import { formatRecordingDuration } from '../lib/recording-duration'

describe('formatRecordingDuration', () => {
  it('formats fractional durations as whole-second time labels', () => {
    expect(formatRecordingDuration(61.6)).toBe('1:02')
    expect(formatRecordingDuration(5.2)).toBe('0:05')
  })

  it('does not render labels for invalid durations', () => {
    expect(formatRecordingDuration(Number.NaN)).toBeNull()
    expect(formatRecordingDuration(Number.POSITIVE_INFINITY)).toBeNull()
    expect(formatRecordingDuration(-1)).toBeNull()
  })
})
