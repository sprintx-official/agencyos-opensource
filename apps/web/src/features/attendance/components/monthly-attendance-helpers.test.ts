import { describe, expect, it } from 'vitest'
import type { AttendanceRecordDTO, TeamMonthlyDay, TeamMonthlyDayState } from '@agencyos/types'
import { dayStatusLabel, dayTone, formatHours, formatMinutes } from './monthly-attendance-helpers'

function record(overrides: Partial<AttendanceRecordDTO> = {}): AttendanceRecordDTO {
  return {
    id: 'record-1',
    userId: 'user-1',
    date: '2026-08-04',
    status: 'CLOSED',
    checkedInAt: '2026-08-04T06:38:00.000Z',
    checkedOutAt: '2026-08-04T15:00:00.000Z',
    leaveReason: null,
    leaveNote: null,
    note: null,
    segments: [],
    breaks: [],
    totals: { netMs: 8 * 3_600_000, breakMs: 30 * 60_000, officeMs: 8 * 3_600_000, remoteMs: 0 },
    expectedStart: '11:00',
    expectedEnd: '20:00',
    graceMinutesApplied: 20,
    isLate: false,
    lateMinutes: 0,
    ...overrides,
  }
}

function day(
  state: TeamMonthlyDayState,
  recordValue: AttendanceRecordDTO | null = null,
): TeamMonthlyDay {
  return {
    date: '2026-08-04',
    netMs: recordValue?.totals.netMs ?? 0,
    officeMs: recordValue?.totals.officeMs ?? 0,
    remoteMs: recordValue?.totals.remoteMs ?? 0,
    status: recordValue?.status ?? null,
    leaveReason: recordValue?.leaveReason ?? null,
    scheduled: state !== 'OFF_DAY',
    state,
    expectedStart: state === 'OFF_DAY' ? null : '11:00',
    expectedEnd: state === 'OFF_DAY' ? null : '20:00',
    record: recordValue,
  }
}

describe('monthly attendance display helpers', () => {
  it('labels daily attendance states with useful detail', () => {
    expect(dayStatusLabel(day('ON_TIME', record()))).toBe('On time')
    expect(dayStatusLabel(day('LATE', record({ isLate: true, lateMinutes: 18 })))).toBe(
      'Late by 18m',
    )
    expect(
      dayStatusLabel(
        day('LEAVE', record({ status: 'ON_LEAVE', leaveReason: 'SICK', totals: zeroTotals() })),
      ),
    ).toBe('Sick leave')
    expect(dayStatusLabel(day('ABSENT'))).toBe('Absent')
    expect(dayStatusLabel(day('MISSED_CHECKOUT', record({ status: 'MISSED_CHECKOUT' })))).toBe(
      'Missed checkout',
    )
  })

  it('formats hour and minute durations compactly', () => {
    expect(formatMinutes(18)).toBe('18m')
    expect(formatMinutes(75)).toBe('1h 15m')
    expect(formatHours(5_400_000)).toBe('1.5h')
  })

  it('assigns every state a semantic tone', () => {
    const states: TeamMonthlyDayState[] = [
      'ON_TIME',
      'LATE',
      'LEAVE',
      'ABSENT',
      'MISSED_CHECKOUT',
      'OFF_DAY',
      'SCHEDULED',
    ]

    for (const state of states) expect(dayTone(state)).not.toBe('')
  })
})

function zeroTotals() {
  return { netMs: 0, breakMs: 0, officeMs: 0, remoteMs: 0 }
}
