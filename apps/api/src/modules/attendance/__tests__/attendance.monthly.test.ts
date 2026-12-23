import { describe, expect, it } from 'vitest'
import type { AttendanceRecordDTO } from '@agencyos/types'
import { buildMonthlyAttendance } from '../attendance.monthly'

const shift = { startTime: '11:00', endTime: '20:00', workingDays: [1, 2, 3, 4, 5] }

function record(date: string, overrides: Partial<AttendanceRecordDTO> = {}): AttendanceRecordDTO {
  const startedAt = `${date}T06:00:00.000Z`
  return {
    id: `record-${date}-${overrides.status ?? 'CLOSED'}`,
    userId: 'user-1',
    date,
    status: 'CLOSED',
    checkedInAt: startedAt,
    checkedOutAt: `${date}T15:00:00.000Z`,
    leaveReason: null,
    leaveNote: null,
    note: null,
    segments: [
      {
        id: `segment-${date}`,
        location: 'OFFICE',
        startedAt,
        endedAt: `${date}T15:00:00.000Z`,
      },
    ],
    breaks: [],
    totals: { netMs: 9 * 3_600_000, breakMs: 0, officeMs: 9 * 3_600_000, remoteMs: 0 },
    expectedStart: '11:00',
    expectedEnd: '20:00',
    graceMinutesApplied: 20,
    isLate: false,
    lateMinutes: 0,
    ...overrides,
  }
}

describe('buildMonthlyAttendance', () => {
  it('classifies recorded, absent, off, and future scheduled days', () => {
    const result = buildMonthlyAttendance({
      month: '2026-08',
      today: '2026-08-10',
      shift,
      records: [record('2026-08-03'), record('2026-08-04', { isLate: true, lateMinutes: 18 })],
    })

    expect(result.heatmap.find((day) => day.date === '2026-08-03')?.state).toBe('ON_TIME')
    expect(result.heatmap.find((day) => day.date === '2026-08-04')?.state).toBe('LATE')
    expect(result.heatmap.find((day) => day.date === '2026-08-05')?.state).toBe('ABSENT')
    expect(result.heatmap.find((day) => day.date === '2026-08-08')?.state).toBe('OFF_DAY')
    expect(result.heatmap.find((day) => day.date === '2026-08-11')?.state).toBe('SCHEDULED')
    expect(result.summary).toMatchObject({
      present: 2,
      onTime: 1,
      late: 1,
      totalLateMinutes: 18,
      absent: 3,
    })
  })

  it('counts leave reasons and explicit no-shows', () => {
    const records = [
      record('2026-08-03', { status: 'ON_LEAVE', leaveReason: 'SICK', totals: zeroTotals() }),
      record('2026-08-04', { status: 'ON_LEAVE', leaveReason: 'CASUAL', totals: zeroTotals() }),
      record('2026-08-05', { status: 'ON_LEAVE', leaveReason: 'ANNUAL', totals: zeroTotals() }),
      record('2026-08-06', { status: 'ON_LEAVE', leaveReason: 'OTHER', totals: zeroTotals() }),
      record('2026-08-07', {
        status: 'NO_SHOW',
        checkedInAt: null,
        checkedOutAt: null,
        totals: zeroTotals(),
      }),
    ]

    const result = buildMonthlyAttendance({ month: '2026-08', today: '2026-08-10', shift, records })

    expect(result.summary.leaves).toEqual({ sick: 1, casual: 1, annual: 1, other: 1, total: 4 })
    expect(result.summary.absent).toBe(1)
    expect(result.heatmap.find((day) => day.date === '2026-08-07')?.state).toBe('ABSENT')
  })

  it('counts a missed checkout as present and retains its late total', () => {
    const result = buildMonthlyAttendance({
      month: '2026-08',
      today: '2026-08-04',
      shift,
      records: [
        record('2026-08-03', {
          status: 'MISSED_CHECKOUT',
          checkedOutAt: null,
          isLate: true,
          lateMinutes: 12,
        }),
      ],
    })

    expect(result.summary).toMatchObject({
      present: 1,
      late: 1,
      totalLateMinutes: 12,
      missedCheckouts: 1,
    })
    expect(result.heatmap.find((day) => day.date === '2026-08-03')?.state).toBe('MISSED_CHECKOUT')
  })

  it('keeps worked off-days present and does not infer absences without a shift', () => {
    const result = buildMonthlyAttendance({
      month: '2026-08',
      today: '2026-08-10',
      shift: null,
      records: [record('2026-08-08')],
    })

    expect(result.summary).toMatchObject({ scheduledWorkdays: 0, present: 1, absent: 0 })
    expect(result.heatmap.find((day) => day.date === '2026-08-08')?.state).toBe('ON_TIME')
    expect(result.heatmap.find((day) => day.date === '2026-08-07')?.state).toBe('OFF_DAY')
  })
})

function zeroTotals() {
  return { netMs: 0, breakMs: 0, officeMs: 0, remoteMs: 0 }
}

it('includes approved fractional leaves without a record and avoids counting linked records twice', () => {
  const leave = {
    type: 'ANNUAL' as const,
    kind: 'HALF_DAY' as const,
    half: 'FIRST' as const,
    isUnpaid: false,
    reason: 'Appointment',
    shortStart: null,
    shortEnd: null,
    startDate: '2026-08-03',
    endDate: '2026-08-03',
  }
  const result = buildMonthlyAttendance({
    month: '2026-08',
    today: '2026-08-04',
    shift,
    records: [record('2026-08-03', { leaveReason: 'ANNUAL' })],
    leaves: [leave],
  })
  expect(result.heatmap[2].leave).toMatchObject({ kind: 'HALF_DAY', type: 'ANNUAL' })
  expect(result.summary.leaves.annual).toBe(0.5)
  expect(result.summary.absent).toBe(0)
  const withoutRecord = buildMonthlyAttendance({
    month: '2026-08',
    today: '2026-08-04',
    shift,
    records: [],
    leaves: [leave],
  })
  expect(withoutRecord.heatmap[2].state).toBe('LEAVE')
  expect(withoutRecord.summary.leaves.total).toBe(0.5)
})
