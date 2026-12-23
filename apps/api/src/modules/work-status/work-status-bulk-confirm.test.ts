import { describe, expect, it } from 'vitest'
import { capacityFromSnapshot, validateConfirmRow } from './work-status-bulk-confirm-state'

describe('capacityFromSnapshot', () => {
  it('subtracts work, leave, approved bench, and pending bench', () => {
    expect(
      capacityFromSnapshot(
        {
          expectedHours: 8,
          approvedWorkHours: 3.73,
          approvedLeaveHours: 0,
          approvedBenchHours: 0,
        },
        1,
      ),
    ).toBe(3.27)
  })

  it('clamps negative capacity to zero', () => {
    expect(
      capacityFromSnapshot(
        {
          expectedHours: 8,
          approvedWorkHours: 7,
          approvedLeaveHours: 2,
          approvedBenchHours: 0,
        },
        0,
      ),
    ).toBe(0)
  })
})

describe('validateConfirmRow', () => {
  it('rejects an overridden work day', () => {
    expect(
      validateConfirmRow(
        { userId: 'user-1', date: '2026-07-27', hours: 1 },
        { remainingHours: 4.27, overridden: true },
      ),
    ).toEqual({ valid: false, message: 'This work day has already been overridden' })
  })

  it('returns the exact current capacity when a preview is stale', () => {
    expect(
      validateConfirmRow(
        { userId: 'user-1', date: '2026-07-27', hours: 4.5 },
        { remainingHours: 4.27, overridden: false },
      ),
    ).toEqual({
      valid: false,
      message: 'Bench time cannot exceed 4h 16m remaining',
    })
  })

  it('accepts a positive duration within the current capacity', () => {
    expect(
      validateConfirmRow(
        { userId: 'user-1', date: '2026-07-27', hours: 3.25 },
        { remainingHours: 4.27, overridden: false },
      ),
    ).toEqual({ valid: true })
  })
})
