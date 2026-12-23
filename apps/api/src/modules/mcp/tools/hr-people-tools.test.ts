import { beforeEach, describe, expect, it, vi } from 'vitest'

const svc = vi.hoisted(() => ({
  getPeopleOverview: vi.fn(),
  listEmployeeRecords: vi.fn(),
  getTeamHours: vi.fn(),
  listBenchRequests: vi.fn(),
}))

vi.mock('../../../shared/lib/prisma', () => ({ prisma: {} }))
vi.mock('../mcp.audit', () => ({ writeAuditLog: vi.fn() }))
vi.mock('../../attendance/attendance.service', () => ({
  todayLocalDate: () => new Date('2026-11-25T00:00:00.000Z'),
}))
vi.mock('../../people-overview/people-overview.service', () => ({
  getPeopleOverview: svc.getPeopleOverview,
}))
vi.mock('../../employees/employees.service', () => ({
  listEmployeeRecords: svc.listEmployeeRecords,
}))
vi.mock('../../hours-sheet/team-hours.service', () => ({ getTeamHours: svc.getTeamHours }))
vi.mock('../../work-status/work-status-bench-list.service', () => ({
  listBenchRequests: svc.listBenchRequests,
}))

import { getPeopleOverviewTool } from './get-people-overview'
import { getEmployeesTool } from './get-employees'
import { getEmployeeTool } from './get-employee'
import { getTimesheetTool } from './get-timesheet'
import { getBenchRequestsTool } from './get-bench-requests'
import type { ToolContext } from '../mcp.tool-wrapper'

const OWNER: ToolContext = { userId: 'o-1', patId: 'pat', role: 'OWNER', scopes: ['bd:read'] }
const HR: ToolContext = { ...OWNER, userId: 'hr-1', role: 'HR' }
const ID = '00000000-0000-4000-8000-000000000001'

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

describe('get_people_overview', () => {
  it('defaults to the last 7 days and drops day cells', async () => {
    svc.getPeopleOverview.mockResolvedValue({
      from: '2026-11-19',
      to: '2026-11-25',
      days: [],
      rows: [{ user: { id: ID }, workedHours: 40, daily: [{ date: '2026-11-19' }] }],
    })
    const out = data(await getPeopleOverviewTool.run({}, HR))
    expect(svc.getPeopleOverview).toHaveBeenCalledWith('2026-11-19', '2026-11-25', undefined)
    expect(out.rows).toEqual([{ user: { id: ID }, workedHours: 40 }])
  })

  it('keeps day cells for one person when asked', async () => {
    svc.getPeopleOverview.mockResolvedValue({ rows: [{ daily: [{ date: '2026-11-01' }] }] })
    const out = data(
      await getPeopleOverviewTool.run(
        { from: '2026-11-01', to: '2026-11-07', userId: ID, includeDays: true },
        HR,
      ),
    )
    expect(svc.getPeopleOverview).toHaveBeenCalledWith('2026-11-01', '2026-11-07', [ID])
    expect(out.rows).toEqual([{ daily: [{ date: '2026-11-01' }] }])
  })
})

describe('employee tools', () => {
  const record = {
    id: 'p1',
    userId: ID,
    employeeCode: 'SX-007',
    cnic: '35202-1234567-1',
    ntn: '1234567-8',
    address: '12 Private Lane',
    emergencyContactName: 'Kin',
    emergencyContactPhone: '+92300000000',
    joiningDate: new Date('2024-03-01T00:00:00.000Z'),
    department: 'Engineering',
    employmentType: 'PERMANENT',
    employmentStatus: 'ACTIVE',
    reportsTo: { id: 'p0', userId: 'lead-1', user: { firstName: 'Lee', lastName: 'D' } },
    user: {
      id: ID,
      firstName: 'Amy',
      lastName: 'R',
      email: 'amy@example.com',
      phone: '+92311111111',
      designation: 'Engineer',
      avatarUrl: 'avatars/amy.png',
      role: 'BUILDER',
      status: 'ACTIVE',
      shift: { id: 's1', name: 'Day' },
      salaryRevisions: [{ basicSalary: 250000 }],
    },
  }

  it('returns only the allowlisted profile fields', async () => {
    svc.listEmployeeRecords.mockResolvedValue([record])
    const out = data(await getEmployeesTool.run({}, HR))
    expect(out.items).toEqual([
      {
        userId: ID,
        name: 'Amy R',
        email: 'amy@example.com',
        designation: 'Engineer',
        role: 'BUILDER',
        accountStatus: 'ACTIVE',
        employeeCode: 'SX-007',
        department: 'Engineering',
        employmentType: 'PERMANENT',
        employmentStatus: 'ACTIVE',
        joiningDate: '2024-03-01',
        reportsTo: { userId: 'lead-1', name: 'Lee D' },
        shift: 'Day',
      },
    ])
    const text = JSON.stringify(out)
    for (const secret of [
      '35202',
      '1234567-8',
      'Private Lane',
      '+923',
      '250000',
      'BANK_TRANSFER',
    ]) {
      expect(text).not.toContain(secret)
    }
  })

  it('filters by query and employment status', async () => {
    svc.listEmployeeRecords.mockResolvedValue([
      record,
      { ...record, userId: 'u2', employeeCode: 'SX-008', employmentStatus: 'RESIGNED' },
    ])
    expect(data(await getEmployeesTool.run({ query: 'sx-008' }, HR)).totalCount).toBe(1)
    expect(data(await getEmployeesTool.run({ employmentStatus: 'ACTIVE' }, HR)).totalCount).toBe(1)
  })

  it('finds one employee or returns not_found', async () => {
    svc.listEmployeeRecords.mockResolvedValue([record])
    expect(data(await getEmployeeTool.run({ userId: ID }, HR))).toMatchObject({
      employeeCode: 'SX-007',
    })
    expect(
      errorCode(await getEmployeeTool.run({ userId: '00000000-0000-4000-8000-000000000009' }, HR)),
    ).toBe('not_found')
  })
})

describe('get_timesheet', () => {
  const team = {
    weekStart: '2026-11-23',
    days: [],
    groups: [
      { role: 'BUILDER', users: [{ user: { id: ID, avatarUrl: 'a.png' }, daily: [] }] },
      { role: 'BD', users: [{ user: { id: 'other' }, daily: [] }] },
    ],
  }

  it("defaults to this week's Monday", async () => {
    svc.getTeamHours.mockResolvedValue(team)
    const out = data(await getTimesheetTool.run({}, OWNER))
    expect(svc.getTeamHours).toHaveBeenCalledWith('2026-11-23')
    expect(JSON.stringify(out)).not.toContain('avatarUrl')
  })

  it('keeps only the requested person', async () => {
    svc.getTeamHours.mockResolvedValue(team)
    const out = data(await getTimesheetTool.run({ weekStart: '2026-11-16', userId: ID }, HR))
    expect(svc.getTeamHours).toHaveBeenCalledWith('2026-11-16')
    expect(out.groups).toEqual([{ role: 'BUILDER', users: [{ user: { id: ID }, daily: [] }] }])
  })
})

describe('get_bench_requests', () => {
  it('passes filters and reports hasMore', async () => {
    svc.listBenchRequests.mockResolvedValue({ items: [{ id: 'b1' }], totalCount: 3 })
    const out = data(
      await getBenchRequestsTool.run({ status: 'PENDING', from: '2026-11-01', limit: 1 }, HR),
    )
    expect(svc.listBenchRequests).toHaveBeenCalledWith({
      status: 'PENDING',
      from: '2026-11-01',
      limit: 1,
    })
    expect(out).toMatchObject({ totalCount: 3, hasMore: true })
  })
})
