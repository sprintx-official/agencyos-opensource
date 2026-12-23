import { describe, it, expect } from 'vitest'
import { computeLate } from '../shift.service'

const shift = {
  startTime: '09:00',
  endTime: '18:00',
  graceMinutes: 10,
  workingDays: [1, 2, 3, 4, 5],
}

function dateAtUTCMinutes(year: number, month: number, day: number, mins: number): Date {
  // The company timezone is UTC+5; we subtract 5h to express "local 09:10" as UTC.
  return new Date(Date.UTC(year, month - 1, day, Math.floor(mins / 60) - 5, mins % 60))
}

describe('computeLate with shortLeaveWindows', () => {
  it('returns isLate=true when no short window matches', () => {
    // Mon May 4 2026 — local 09:30 is past grace and 30 minutes after shift start.
    const r = computeLate({ shift, checkInAt: dateAtUTCMinutes(2026, 5, 4, 9 * 60 + 30) })
    expect(r.isLate).toBe(true)
    expect(r.lateMinutes).toBe(30)
  })

  it('returns isLate=false when check-in falls inside an approved short window', () => {
    // Same time, but with an approved short 09:00–11:00 window
    const r = computeLate({
      shift,
      checkInAt: dateAtUTCMinutes(2026, 5, 4, 9 * 60 + 30),
      shortLeaveWindows: [{ start: '09:00', end: '11:00' }],
    })
    expect(r.isLate).toBe(false)
    expect(r.lateMinutes).toBe(0)
  })

  it('returns isLate=true when check-in is after the short window ends', () => {
    const r = computeLate({
      shift,
      checkInAt: dateAtUTCMinutes(2026, 5, 4, 11 * 60 + 30),
      shortLeaveWindows: [{ start: '09:00', end: '11:00' }],
    })
    expect(r.isLate).toBe(true)
  })
})
