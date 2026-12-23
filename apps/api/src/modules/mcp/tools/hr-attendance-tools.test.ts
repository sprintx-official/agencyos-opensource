import { beforeEach, describe, expect, it, vi } from 'vitest'

const svc = vi.hoisted(() => ({
  getTeamDaily: vi.fn(),
  getTeamWeekly: vi.fn(),
  getTeamMonthly: vi.fn(),
  getYearlyAttendance: vi.fn(),
  getPeopleOverview: vi.fn(),
  listAllShiftsWithCounts: vi.fn(),
  attendanceHolidays: vi.fn(),
}))

vi.mock('../../../shared/lib/prisma', () => ({ prisma: {} }))
vi.mock('../mcp.audit', () => ({ writeAuditLog: vi.fn() }))
vi.mock('../../attendance/attendance.service', () => ({
  todayLocalDate: () => new Date('2026-11-25T00:00:00.000Z'),
}))
vi.mock('../../attendance/attendance.team.service', () => ({
  getTeamDaily: svc.getTeamDaily,
  getTeamWeekly: svc.getTeamWeekly,
  getTeamMonthly: svc.getTeamMonthly,
}))
vi.mock('../../attendance/attendance-yearly.service', () => ({
  getYearlyAttendance: svc.getYearlyAttendance,
}))
vi.mock('../../people-overview/people-overview.service', () => ({
  getPeopleOverview: svc.getPeopleOverview,
}))
vi.mock('../../attendance/shift.service', () => ({
  listAllShiftsWithCounts: svc.listAllShiftsWithCounts,
}))
vi.mock('../../attendance/attendance-holidays.service', () => ({
  attendanceHolidays: svc.attendanceHolidays,
}))

import { getAttendanceDayTool } from './get-attendance-day'
import { getAttendanceReportTool } from './get-attendance-report'
import { getAttendanceExceptionsTool } from './get-attendance-exceptions'
import { getShiftsAndHolidaysTool } from './get-shifts-and-holidays'
import type { ToolContext } from '../mcp.tool-wrapper'

const HR: ToolContext = { userId: 'hr-1', patId: 'pat', role: 'HR', scopes: ['bd:read'] }
const USER_ID = '00000000-0000-4000-8000-000000000001'

function data(result: { ok: boolean; data?: unknown }) {
  expect(result.ok).toBe(true)
  return result.data as Record<string, unknown>
}

function errorCode(result: { ok: boolean; error?: { code: string } }) {
  expect(result.ok).toBe(false)
  return result.error?.code
}

beforeEach(() => {
  for (const fn of Object.values(svc)) fn.mockReset()
})

describe('get_attendance_day', () => {
  it('defaults to the company date and strips avatars and holiday recipients', async () => {
    svc.getTeamDaily.mockResolvedValue({
      date: '2026-11-25',
      summary: { present: 1 },
      rows: [
        {
          user: { id: USER_ID, firstName: 'A', lastName: 'B', avatarUrl: 'avatars/a.png' },
          holiday: { id: 'h1', name: 'Eid', days: 1, userIds: ['x', 'y'] },
        },
      ],
    })
    const out = data(await getAttendanceDayTool.run({}, HR))
    expect(svc.getTeamDaily).toHaveBeenCalledWith('2026-11-25', undefined)
    const text = JSON.stringify(out)
    expect(text).not.toContain('avatarUrl')
    expect(text).not.toContain('userIds')
    expect(text).toContain('Eid')
  })

  it('limits to one person when userId is given', async () => {
    svc.getTeamDaily.mockResolvedValue({ date: '2026-11-20', summary: {}, rows: [] })
    await getAttendanceDayTool.run({ date: '2026-11-20', userId: USER_ID }, HR)
    expect(svc.getTeamDaily).toHaveBeenCalledWith('2026-11-20', [USER_ID])
  })

  it('rejects an impossible date without querying', async () => {
    expect(errorCode(await getAttendanceDayTool.run({ date: '2026-02-30' }, HR))).toBe(
      'invalid_input',
    )
    expect(svc.getTeamDaily).not.toHaveBeenCalled()
  })
})

describe('get_attendance_report', () => {
  it.each([{}, { month: '2026-11', weekStart: '2026-11-23' }])(
    'needs exactly one period (%o)',
    async (input) => {
      expect(errorCode(await getAttendanceReportTool.run(input, HR))).toBe('invalid_input')
    },
  )

  it('returns monthly totals without day cells by default', async () => {
    svc.getTeamMonthly.mockResolvedValue({
      month: '2026-11',
      users: [{ user: { id: USER_ID }, daysPresent: 18, heatmap: [{ date: '2026-11-02' }] }],
    })
    const out = data(await getAttendanceReportTool.run({ month: '2026-11' }, HR))
    expect(svc.getTeamMonthly).toHaveBeenCalledWith('2026-11', undefined)
    expect(out).toMatchObject({ period: 'month', users: [{ daysPresent: 18 }] })
    expect(JSON.stringify(out)).not.toContain('heatmap')
  })

  it('adds day cells without raw records when includeDays is set', async () => {
    svc.getTeamMonthly.mockResolvedValue({
      month: '2026-11',
      users: [{ user: { id: USER_ID }, heatmap: [{ date: '2026-11-02', record: { id: 'r' } }] }],
    })
    const out = data(
      await getAttendanceReportTool.run(
        { month: '2026-11', userId: USER_ID, includeDays: true },
        HR,
      ),
    )
    expect(svc.getTeamMonthly).toHaveBeenCalledWith('2026-11', [USER_ID])
    expect(out).toMatchObject({ users: [{ days: [{ date: '2026-11-02' }] }] })
    expect(JSON.stringify(out)).not.toContain('"record"')
  })

  it('passes weekStart and the person through for a week', async () => {
    svc.getTeamWeekly.mockResolvedValue({ weekStart: '2026-11-23', users: [] })
    const out = data(
      await getAttendanceReportTool.run({ weekStart: '2026-11-23', userId: USER_ID }, HR),
    )
    expect(svc.getTeamWeekly).toHaveBeenCalledWith('2026-11-23', [USER_ID])
    expect(out.period).toBe('week')
  })

  it('needs userId for a yearly report', async () => {
    expect(errorCode(await getAttendanceReportTool.run({ year: 2026 }, HR))).toBe('invalid_input')
    expect(svc.getYearlyAttendance).not.toHaveBeenCalled()
  })

  it('returns not_found when the yearly report has no employee', async () => {
    svc.getYearlyAttendance.mockResolvedValue(null)
    expect(errorCode(await getAttendanceReportTool.run({ year: 2026, userId: USER_ID }, HR))).toBe(
      'not_found',
    )
  })

  it('drops yearly day cells unless asked', async () => {
    svc.getYearlyAttendance.mockResolvedValue({
      year: 2026,
      user: { id: USER_ID },
      months: [{ month: '2026-01', days: [{ date: '2026-01-02' }], summary: { late: 1 } }],
      summary: { late: 1 },
    })
    const out = data(await getAttendanceReportTool.run({ year: 2026, userId: USER_ID }, HR))
    expect(svc.getYearlyAttendance).toHaveBeenCalledWith(USER_ID, 2026)
    expect(out).toMatchObject({ period: 'year', months: [{ month: '2026-01' }] })
    expect(JSON.stringify(out)).not.toContain('2026-01-02')
  })
})

describe('get_attendance_exceptions', () => {
  it('defaults to the last 7 days and keeps only missed checkouts and no-shows', async () => {
    svc.getPeopleOverview.mockResolvedValue({
      rows: [
        {
          user: { id: 'u2', firstName: 'Zed', lastName: 'Q' },
          daily: [
            { date: '2026-11-24', attendanceStatus: 'NO_SHOW', workedHours: 0 },
            { date: '2026-11-23', attendanceStatus: 'CLOSED', workedHours: 8 },
          ],
        },
        {
          user: { id: 'u1', firstName: 'Amy', lastName: 'R' },
          daily: [{ date: '2026-11-20', attendanceStatus: 'MISSED_CHECKOUT', workedHours: 3 }],
        },
      ],
    })
    const out = data(await getAttendanceExceptionsTool.run({}, HR))
    expect(svc.getPeopleOverview).toHaveBeenCalledWith('2026-11-19', '2026-11-25', undefined)
    expect(out).toEqual({
      from: '2026-11-19',
      to: '2026-11-25',
      totalCount: 2,
      items: [
        {
          date: '2026-11-20',
          status: 'MISSED_CHECKOUT',
          user: { id: 'u1', name: 'Amy R' },
          workedHours: 3,
        },
        {
          date: '2026-11-24',
          status: 'NO_SHOW',
          user: { id: 'u2', name: 'Zed Q' },
          workedHours: 0,
        },
      ],
    })
  })

  it('refuses ranges over 62 days', async () => {
    expect(
      errorCode(
        await getAttendanceExceptionsTool.run({ from: '2026-01-01', to: '2026-03-31' }, HR),
      ),
    ).toBe('invalid_input')
    expect(svc.getPeopleOverview).not.toHaveBeenCalled()
  })
})

describe('get_shifts_and_holidays', () => {
  it('reads the whole year and hides who each holiday applies to', async () => {
    svc.listAllShiftsWithCounts.mockResolvedValue([{ id: 's1', name: 'Day', assignedUserCount: 9 }])
    svc.attendanceHolidays.mockResolvedValue([
      { id: 'h1', name: 'Eid', date: '2026-03-20', days: 1, userIds: [] },
      { id: 'h2', name: 'Local', date: '2026-08-01', days: 0.5, userIds: ['a', 'b'] },
    ])
    const out = data(await getShiftsAndHolidaysTool.run({}, HR))
    expect(svc.attendanceHolidays).toHaveBeenCalledWith(
      new Date('2026-01-01T00:00:00.000Z'),
      new Date('2027-01-01T00:00:00.000Z'),
    )
    expect(out.holidays).toEqual([
      { name: 'Eid', date: '2026-03-20', days: 1, appliesToEveryone: true, appliesToCount: 0 },
      { name: 'Local', date: '2026-08-01', days: 0.5, appliesToEveryone: false, appliesToCount: 2 },
    ])
    expect(JSON.stringify(out)).not.toContain('userIds')
  })
})
