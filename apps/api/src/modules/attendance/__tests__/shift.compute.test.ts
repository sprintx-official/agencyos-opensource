import { describe, it, expect } from 'vitest'
import { computeLate } from '../shift.service'

const at = (iso: string) => new Date(iso)

describe('computeLate', () => {
  it('returns isLate=false when no shift is provided', () => {
    const out = computeLate({ shift: null, checkInAt: at('2026-05-20T11:30:00+05:00') })
    expect(out).toEqual({ isLate: false, lateMinutes: 0, snapshot: null })
  })

  it('returns isLate=false on an off-day (weekday not in workingDays)', () => {
    // 2026-05-23 is a Saturday (ISO weekday 6)
    const out = computeLate({
      shift: {
        startTime: '11:00',
        endTime: '20:00',
        graceMinutes: 20,
        workingDays: [1, 2, 3, 4, 5],
      },
      checkInAt: at('2026-05-23T11:45:00+05:00'),
    })
    expect(out).toEqual({ isLate: false, lateMinutes: 0, snapshot: null })
  })

  it('returns lateMinutes=0 when check-in is before shift start', () => {
    const out = computeLate({
      shift: {
        startTime: '11:00',
        endTime: '20:00',
        graceMinutes: 20,
        workingDays: [1, 2, 3, 4, 5],
      },
      checkInAt: at('2026-05-20T10:30:00+05:00'), // Wed
    })
    expect(out.isLate).toBe(false)
    expect(out.lateMinutes).toBe(0)
    expect(out.snapshot).toEqual({
      expectedStart: '11:00',
      expectedEnd: '20:00',
      graceMinutesApplied: 20,
    })
  })

  it('returns lateMinutes=0 when check-in is exactly at the grace boundary', () => {
    const out = computeLate({
      shift: {
        startTime: '11:00',
        endTime: '20:00',
        graceMinutes: 20,
        workingDays: [1, 2, 3, 4, 5],
      },
      checkInAt: at('2026-05-20T11:20:00+05:00'),
    })
    expect(out.isLate).toBe(false)
    expect(out.lateMinutes).toBe(0)
  })

  it('measures lateMinutes from shift start after grace expires', () => {
    const out = computeLate({
      shift: {
        startTime: '11:00',
        endTime: '20:00',
        graceMinutes: 20,
        workingDays: [1, 2, 3, 4, 5],
      },
      checkInAt: at('2026-05-20T11:23:00+05:00'),
    })
    expect(out.isLate).toBe(true)
    expect(out.lateMinutes).toBe(23)
  })

  it('rounds down lateMinutes (floor)', () => {
    const out = computeLate({
      shift: {
        startTime: '11:00',
        endTime: '20:00',
        graceMinutes: 20,
        workingDays: [1, 2, 3, 4, 5],
      },
      checkInAt: at('2026-05-20T11:23:59+05:00'),
    })
    expect(out.lateMinutes).toBe(23)
  })

  it('handles 8am shift with no grace', () => {
    const out = computeLate({
      shift: {
        startTime: '08:00',
        endTime: '17:00',
        graceMinutes: 0,
        workingDays: [1, 2, 3, 4, 5],
      },
      checkInAt: at('2026-05-20T08:01:00+05:00'),
    })
    expect(out.isLate).toBe(true)
    expect(out.lateMinutes).toBe(1)
  })
})
