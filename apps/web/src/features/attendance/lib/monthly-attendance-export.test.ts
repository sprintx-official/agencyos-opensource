import { describe, expect, it } from 'vitest'
import { unzipSync, strFromU8 } from 'fflate'
import type { TeamMonthlyDTO, TeamMonthlyDay } from '@agencyos/types'
import { buildMonthlyExport, monthlyExportCsv } from './monthly-attendance-export'
import { monthlyAttendanceWorkbook } from './monthly-attendance-workbook'

function fixture(): TeamMonthlyDTO {
  const day = {
    date: '2026-10-01',
    scheduled: true,
    state: 'ON_TIME',
    expectedStart: '11:00',
    expectedEnd: '20:00',
    netMs: 4.5 * 3_600_000,
    remoteMs: 4.5 * 3_600_000,
    officeMs: 0,
    holiday: { name: 'Tour', days: 0.5 },
    record: {
      checkedInAt: '2026-10-01T06:00:00Z',
      checkedOutAt: '2026-10-01T10:30:00Z',
      status: 'CLOSED',
    },
  } as TeamMonthlyDay
  return {
    month: '2026-10',
    users: [
      {
        user: { firstName: '=HYPERLINK("bad")', lastName: 'A & B' },
        employeeCode: 'SPX014',
        workdaysInMonth: 21.5,
        summary: { late: 0, holidays: 0.5, absent: 0 },
        heatmap: [day],
      },
    ],
  } as TeamMonthlyDTO
}

describe('monthly attendance exports', () => {
  it('pairs check-in/out rows, uses company time, employee codes and fractional totals', () => {
    const report = buildMonthlyExport(fixture())
    expect(report.dateCount).toBe(31)
    expect(report.rows[1].slice(0, 5).map((cell) => cell.value)).toEqual([
      1,
      'SPX014',
      '=HYPERLINK("bad") A & B',
      'Check in',
      '11:00 AM',
    ])
    expect(report.rows[2][4].value).toBe('3:30 PM')
    expect(report.rows[1].slice(35).map((cell) => cell.value)).toEqual([
      21.5, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0.5, 0,
    ])
  })
  it('distinguishes leave equivalents, short-leave occurrences and missing punches', () => {
    const data = fixture()
    const base = data.users[0].heatmap[0]
    data.users[0].heatmap = [
      {
        ...base,
        record: null,
        holiday: null,
        leave: {
          kind: 'HALF_DAY',
          type: 'ANNUAL',
          isUnpaid: false,
          half: 'FIRST',
          reason: '',
          shortStart: null,
          shortEnd: null,
        },
      },
      {
        ...base,
        date: '2026-10-02',
        record: null,
        holiday: null,
        leave: {
          kind: 'SHORT',
          type: null,
          isUnpaid: true,
          half: null,
          reason: '',
          shortStart: '15:00',
          shortEnd: '17:00',
        },
      },
      {
        ...base,
        date: '2026-10-03',
        record: { ...base.record!, status: 'MISSED_CHECKOUT', checkedOutAt: null },
      },
    ]
    const report = buildMonthlyExport(data)
    expect(report.rows[1][4].value).toBe('AL ½')
    expect(report.rows[1][5].value).toBe('NP SH')
    expect(report.rows[2][6].value).toBe('MC')
    expect(report.rows[1].slice(37, 44).map((cell) => cell.value)).toEqual([
      1, 0.25, 0.5, 0, 0, 1, 1,
    ])
  })
  it('handles leap February and empty employee codes without invented identifiers', () => {
    const data = fixture()
    data.month = '2028-02'
    data.users[0].employeeCode = null
    const report = buildMonthlyExport(data)
    expect(report.dateCount).toBe(29)
    expect(report.rows[1][1].value).toBe('')
  })
  it('escapes CSV quoting and spreadsheet formulas', () => {
    const csv = monthlyExportCsv(buildMonthlyExport(fixture()))
    expect(csv).toContain('"\'=HYPERLINK(""bad"") A & B"')
    expect(csv.split('\r\n')).toHaveLength(3)
  })
  it('produces an Excel workbook with merged pairs, frozen headers, legend and safe literal text', () => {
    const files = unzipSync(monthlyAttendanceWorkbook(buildMonthlyExport(fixture())))
    const sheet = strFromU8(files['xl/worksheets/sheet1.xml'])
    expect(sheet).toContain('topLeftCell="E2"')
    expect(sheet).toContain('ref="B2:B3"')
    expect(sheet).toContain('ref="AJ2:AJ3"')
    expect(sheet).toContain('=HYPERLINK(&quot;bad&quot;) A &amp; B')
    expect(sheet).not.toContain('<f>')
    expect(strFromU8(files['xl/workbook.xml'])).toContain('name="Oct-26"')
    expect(strFromU8(files['xl/worksheets/sheet2.xml'])).toContain('Asia/Karachi')
  })
})
