import { describe, expect, it } from 'vitest'
import type { AttendanceRecordDTO } from '../types'
import { deriveState, dutyCaption } from './duty-helpers'

function record(overrides: Partial<AttendanceRecordDTO> = {}): AttendanceRecordDTO {
  return {
    id: 'rec-1',
    userId: 'user-1',
    date: '2026-09-30',
    status: 'OPEN',
    checkedInAt: null,
    checkedOutAt: null,
    leaveReason: null,
    leaveNote: null,
    note: null,
    segments: [],
    breaks: [],
    totals: { netMs: 0, breakMs: 0, officeMs: 0, remoteMs: 0 },
    expectedStart: null,
    expectedEnd: null,
    graceMinutesApplied: null,
    isLate: false,
    lateMinutes: 0,
    ...overrides,
  }
}

describe('deriveState', () => {
  it('returns OUT when there is no record', () => {
    expect(deriveState(null)).toBe('OUT')
  })

  it('keeps a half-day leave day check-inable', () => {
    expect(
      deriveState(record({ status: 'ON_LEAVE', leaveReason: 'CASUAL', leaveKind: 'HALF_DAY' })),
    ).toBe('OUT')
  })

  it('treats a full-day leave as LEAVE', () => {
    expect(
      deriveState(record({ status: 'ON_LEAVE', leaveReason: 'ANNUAL', leaveKind: 'FULL_DAY' })),
    ).toBe('LEAVE')
  })

  it('still treats a leave record without a kind as LEAVE', () => {
    expect(deriveState(record({ status: 'ON_LEAVE', leaveReason: 'SICK' }))).toBe('LEAVE')
  })

  it('keeps an OPEN half-day record on duty so it can be checked out', () => {
    expect(
      deriveState(record({ status: 'OPEN', leaveReason: 'CASUAL', leaveKind: 'HALF_DAY' })),
    ).toBe('DUTY')
  })

  it('reports BREAK while a break is open', () => {
    expect(
      deriveState(
        record({
          status: 'OPEN',
          breaks: [{ id: 'b1', startedAt: '2026-09-30T10:00:00.000Z', endedAt: null }],
        }),
      ),
    ).toBe('BREAK')
  })

  it('reports CLOSED after checkout', () => {
    expect(deriveState(record({ status: 'CLOSED' }))).toBe('CLOSED')
  })
})

describe('dutyCaption', () => {
  it('hints the half-day check-in when out on a half-day leave', () => {
    expect(
      dutyCaption(
        'OUT',
        record({ status: 'ON_LEAVE', leaveReason: 'CASUAL', leaveKind: 'HALF_DAY' }),
      ),
    ).toBe('Half-day leave · tap to check in')
  })

  it('keeps the default prompt for a plain day', () => {
    expect(dutyCaption('OUT', null)).toBe('Tap to start your day')
  })
})
