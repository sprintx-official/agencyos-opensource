import { describe, expect, it } from 'vitest'
import type { AttendanceRecordDTO } from '@agencyos/types'
import { buildYearlyAttendance } from '../attendance-yearly'

const shift = { startTime: '09:00', endTime: '18:00', workingDays: [1, 2, 3, 4, 5] }
const input = {
  year: 2024,
  today: '2024-03-06',
  joiningDate: '2024-01-02',
  shift,
  records: [],
  leaves: [],
}
const leave = {
  startDate: '2024-02-01',
  endDate: '2024-02-01',
  type: 'CASUAL' as const,
  kind: 'FULL_DAY' as const,
  isUnpaid: false,
  reason: 'Personal',
  half: null,
  shortStart: null,
  shortEnd: null,
}

function record(date: string, extra: Partial<AttendanceRecordDTO> = {}): AttendanceRecordDTO {
  return {
    id: date,
    userId: 'u1',
    date,
    status: 'CLOSED',
    checkedInAt: `${date}T04:00:00Z`,
    checkedOutAt: `${date}T13:00:00Z`,
    leaveReason: null,
    leaveNote: null,
    note: null,
    segments: [],
    breaks: [],
    totals: { netMs: 3600000, officeMs: 3600000, remoteMs: 0, breakMs: 0 },
    expectedStart: '09:00',
    expectedEnd: '18:00',
    graceMinutesApplied: 0,
    isLate: false,
    lateMinutes: 0,
    ...extra,
  }
}

describe('yearly attendance', () => {
  it('includes leap day and excludes dates before joining from inferred absence', () => {
    const result = buildYearlyAttendance(input)
    expect(result.months).toHaveLength(12)
    expect(result.months[1].days).toHaveLength(29)
    expect(result.months[0].days[0].notEmployed).toBe(true)
    expect(result.months[0].summary.absent).toBe(22)
    expect(result.months[2].days[5].state).toBe('SCHEDULED')
    expect(result.months[3].summary.absent).toBe(0)
  })

  it('clips cross-year approved leave and does not double count a linked record', () => {
    const result = buildYearlyAttendance({
      ...input,
      joiningDate: null,
      leaves: [{ ...leave, startDate: '2023-12-30', endDate: '2024-01-02' }],
      records: [
        record('2024-01-02', {
          status: 'ON_LEAVE',
          leaveReason: 'CASUAL',
          totals: { netMs: 0, officeMs: 0, remoteMs: 0, breakMs: 0 },
        }),
      ],
    })
    expect(result.summary.totalLeave).toBe(2)
    expect(result.summary.casual).toBe(2)
    expect(result.months[0].days[1].state).toBe('LEAVE')
  })

  it('weights partial leave and preserves work done during partial leave', () => {
    const result = buildYearlyAttendance({
      ...input,
      leaves: [
        { ...leave, kind: 'HALF_DAY', isUnpaid: true },
        { ...leave, startDate: '2024-02-02', endDate: '2024-02-02', kind: 'SHORT', type: null },
      ],
      records: [record('2024-02-01'), record('2024-02-02', { isLate: true, lateMinutes: 15 })],
    })
    expect(result.summary).toMatchObject({
      totalLeave: 0.75,
      casual: 0.5,
      halfDay: 0.5,
      unpaid: 0.5,
      shortLeave: 0.25,
      workedDays: 2,
      late: 1,
    })
    expect(result.months[1].days[0].leave?.kind).toBe('HALF_DAY')
  })

  it('counts legacy unlinked leave but never infers absence without a shift', () => {
    const result = buildYearlyAttendance({
      ...input,
      shift: null,
      records: [
        record('2024-02-01', {
          status: 'ON_LEAVE',
          leaveReason: 'SICK',
          leaveKind: 'HALF_DAY',
          checkedInAt: null,
          totals: { netMs: 0, officeMs: 0, remoteMs: 0, breakMs: 0 },
        }),
      ],
    })
    expect(result.summary).toMatchObject({ sick: 0.5, totalLeave: 0.5, absent: 0 })
  })

  it('leaves unknown joining dates unknown and ignores records from other years', () => {
    const result = buildYearlyAttendance({
      ...input,
      joiningDate: null,
      records: [record('2023-02-01')],
    })
    expect(result.summary.workedDays).toBe(0)
    expect(result.months[0].days[0].notEmployed).toBe(false)
  })
})
