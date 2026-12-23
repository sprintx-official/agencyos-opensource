import { describe, expect, it } from 'vitest'
import type { AttendanceRecordDTO } from '@agencyos/types'
import { buildDailyAttendance, type DailyRosterRowInput } from '../daily-summary'

function record(userId: string, overrides: Partial<AttendanceRecordDTO> = {}): AttendanceRecordDTO {
  return {
    id: `record-${userId}`,
    userId,
    date: '2026-08-20',
    status: 'CLOSED',
    checkedInAt: '2026-08-20T06:20:00.000Z',
    checkedOutAt: '2026-08-20T14:00:00.000Z',
    leaveReason: null,
    leaveNote: null,
    note: null,
    segments: [],
    breaks: [],
    totals: { netMs: 1, breakMs: 0, officeMs: 1, remoteMs: 0 },
    expectedStart: '11:00',
    expectedEnd: '20:00',
    graceMinutesApplied: 15,
    isLate: false,
    lateMinutes: 0,
    ...overrides,
  }
}

function source(
  id: string,
  startTime: string | null,
  overrides: Partial<DailyRosterRowInput> = {},
): DailyRosterRowInput {
  return {
    user: {
      id,
      firstName: id,
      lastName: 'Employee',
      avatarUrl: null,
      role: 'BUILDER',
      status: 'ACTIVE',
      shift: startTime ? { id: `shift-${id}`, name: 'Day', startTime, endTime: '20:00' } : null,
    },
    department: 'Engineering',
    shiftWorkingDays: startTime ? [1, 2, 3, 4, 5] : null,
    record: null,
    ...overrides,
  }
}

describe('buildDailyAttendance', () => {
  const now = new Date('2026-08-20T07:00:00.000Z')

  it('classifies the daily roster and builds reconciled totals', () => {
    const result = buildDailyAttendance(
      '2026-08-20',
      [
        source('present', '11:00', {
          record: record('present', { isLate: true, lateMinutes: 20 }),
        }),
        source('upcoming', '15:00'),
        source('overdue', '09:00'),
        source('leave', '11:00', {
          record: record('leave', {
            status: 'ON_LEAVE',
            checkedInAt: null,
            checkedOutAt: null,
            leaveReason: 'CASUAL',
          }),
        }),
        source('unscheduled', null),
      ],
      now,
    )

    expect(result.rows.map((row) => row.presence)).toEqual([
      'PRESENT',
      'UPCOMING_SHIFT',
      'OVERDUE',
      'ON_LEAVE',
      'UNSCHEDULED',
    ])
    expect(result.summary).toEqual({
      totalStrength: 5,
      present: 1,
      notPresent: 3,
      late: 1,
      onLeave: 1,
      remote: 0,
    })
  })

  it('keeps an explicit no-show out of present even with a retained check-in', () => {
    const result = buildDailyAttendance(
      '2026-08-20',
      [source('no-show', '09:00', { record: record('no-show', { status: 'NO_SHOW' }) })],
      now,
    )

    expect(result.rows[0].presence).toBe('OVERDUE')
    expect(result.summary.present).toBe(0)
    expect(result.summary.notPresent).toBe(1)
  })

  it('counts only a present employee with an open remote segment as remote', () => {
    const remoteRecord = record('remote', {
      status: 'OPEN',
      checkedOutAt: null,
      segments: [
        {
          id: 'remote-segment',
          location: 'REMOTE',
          startedAt: '2026-08-20T06:20:00.000Z',
          endedAt: null,
        },
      ],
    })
    const result = buildDailyAttendance(
      '2026-08-20',
      [source('remote', '11:00', { record: remoteRecord })],
      now,
    )

    expect(result.summary.remote).toBe(1)
  })

  it('marks an off-day as unscheduled and preserves a missing department', () => {
    const result = buildDailyAttendance(
      '2026-08-20',
      [source('off-day', '11:00', { department: null, shiftWorkingDays: [1] })],
      now,
    )

    expect(result.rows[0].presence).toBe('UNSCHEDULED')
    expect(result.rows[0].department).toBeNull()
  })
  it('keeps full paid holidays out of missing attendance and late totals', () => {
    const result = buildDailyAttendance(
      '2026-08-20',
      [source('tour', '09:00', { holiday: { name: 'Company tour', days: 1 } })],
      now,
    )
    expect(result.rows[0].presence).toBe('ON_HOLIDAY')
    expect(result.summary).toMatchObject({ notPresent: 0, late: 0, holidays: 1 })
  })
})
