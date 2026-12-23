import { beforeEach, describe, expect, it, vi } from 'vitest'

const svc = vi.hoisted(() => {
  class LeaveError extends Error {
    constructor(
      public code: string,
      message: string,
    ) {
      super(message)
    }
  }
  return {
    LeaveError,
    listAllRequests: vi.fn(),
    listAllocations: vi.fn(),
    getLeaveDetails: vi.fn(),
    getPeopleOverview: vi.fn(),
    attendanceHolidays: vi.fn(),
    findUsers: vi.fn(),
  }
})

vi.mock('../../../shared/lib/prisma', () => ({ prisma: { user: { findMany: svc.findUsers } } }))
vi.mock('../mcp.audit', () => ({ writeAuditLog: vi.fn() }))
vi.mock('../../attendance/attendance.service', () => ({
  todayLocalDate: () => new Date('2026-11-25T00:00:00.000Z'),
}))
vi.mock('../../leaves/leaves.admin.service', () => ({
  listAllRequests: svc.listAllRequests,
  listAllocations: svc.listAllocations,
}))
vi.mock('../../leaves/leave-history', () => ({ getLeaveDetails: svc.getLeaveDetails }))
vi.mock('../../leaves/leaves.service', () => ({ LeaveError: svc.LeaveError }))
vi.mock('../../people-overview/people-overview.service', () => ({
  getPeopleOverview: svc.getPeopleOverview,
}))
vi.mock('../../attendance/attendance-holidays.service', () => ({
  attendanceHolidays: svc.attendanceHolidays,
}))

import { getLeaveRequestsTool } from './get-leave-requests'
import { getLeaveRequestTool } from './get-leave-request'
import { getLeaveBalancesTool } from './get-leave-balances'
import { getWhosOutTool } from './get-whos-out'
import type { ToolContext } from '../mcp.tool-wrapper'

const HR: ToolContext = { userId: 'hr-1', patId: 'pat', role: 'HR', scopes: ['bd:read'] }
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
  for (const fn of Object.values(svc))
    if (typeof fn === 'function' && 'mockReset' in fn) fn.mockReset()
})

describe('get_leave_requests', () => {
  it('passes the filters to the HR request list', async () => {
    svc.listAllRequests.mockResolvedValue([])
    await getLeaveRequestsTool.run(
      { status: 'PENDING', type: 'SICK', userId: ID, from: '2026-11-01', to: '2026-11-30' },
      HR,
    )
    expect(svc.listAllRequests).toHaveBeenCalledWith({
      status: 'PENDING',
      type: 'SICK',
      userId: ID,
      from: '2026-11-01',
      to: '2026-11-30',
    })
  })

  it('pages 100 at a time', async () => {
    svc.listAllRequests.mockResolvedValue(Array.from({ length: 250 }, (_, i) => ({ id: `r${i}` })))
    const second = data(await getLeaveRequestsTool.run({ page: 2 }, HR))
    expect(second).toMatchObject({ totalCount: 250, page: 2, hasMore: true, nextPage: 3 })
    expect((second.items as Array<{ id: string }>)[0].id).toBe('r100')
    const last = data(await getLeaveRequestsTool.run({ page: 3 }, HR))
    expect(last).toMatchObject({ hasMore: false, nextPage: null })
    expect(last.items).toHaveLength(50)
  })

  it('rejects an impossible date', async () => {
    expect(errorCode(await getLeaveRequestsTool.run({ from: '2026-13-01' }, HR))).toBe(
      'invalid_input',
    )
  })
})

describe('get_leave_request', () => {
  it('returns the request with its history', async () => {
    svc.getLeaveDetails.mockResolvedValue({ request: { id: ID }, history: [], actorNames: {} })
    expect(data(await getLeaveRequestTool.run({ requestId: ID }, HR))).toMatchObject({
      request: { id: ID },
    })
  })

  it('maps a missing request to not_found', async () => {
    svc.getLeaveDetails.mockRejectedValue(new svc.LeaveError('NOT_FOUND', 'missing'))
    expect(errorCode(await getLeaveRequestTool.run({ requestId: ID }, HR))).toBe('not_found')
  })

  it('does not hide other failures', async () => {
    svc.getLeaveDetails.mockRejectedValue(new Error('db down'))
    expect(errorCode(await getLeaveRequestTool.run({ requestId: ID }, HR))).toBe('internal_error')
  })
})

describe('get_leave_balances', () => {
  const allocation = {
    id: 'a1',
    userId: ID,
    year: 2026,
    type: 'ANNUAL',
    totalDays: 14,
    used: 4,
    remaining: 10,
    note: null,
  }

  it('reads one person for this year', async () => {
    svc.listAllocations.mockResolvedValue([allocation])
    const out = data(await getLeaveBalancesTool.run({ userId: ID }, HR))
    expect(svc.listAllocations).toHaveBeenCalledWith(ID, 2026)
    expect(svc.findUsers).not.toHaveBeenCalled()
    expect(out).toEqual({
      year: 2026,
      people: [
        {
          userId: ID,
          name: null,
          balances: [{ type: 'ANNUAL', totalDays: 14, used: 4, remaining: 10, note: null }],
        },
      ],
    })
  })

  it('lists every active non-owner, non-client team member', async () => {
    svc.findUsers.mockResolvedValue([
      { id: 'u1', firstName: 'Amy', lastName: 'R' },
      { id: 'u2', firstName: 'Bo', lastName: 'S' },
    ])
    svc.listAllocations.mockResolvedValue([allocation])
    const out = data(await getLeaveBalancesTool.run({ year: 2025 }, HR))
    expect(svc.findUsers.mock.calls[0][0].where).toEqual({
      deletedAt: null,
      status: 'ACTIVE',
      role: { notIn: ['OWNER', 'CLIENT'] },
    })
    expect(svc.listAllocations.mock.calls).toEqual([
      ['u1', 2025],
      ['u2', 2025],
    ])
    expect(out.people).toHaveLength(2)
  })
})

describe('get_whos_out', () => {
  it('combines approved leave, bench days and holidays without leave reasons', async () => {
    svc.listAllRequests.mockResolvedValue([
      {
        userId: 'u1',
        userName: 'Amy R',
        type: 'SICK',
        kind: 'FULL',
        half: null,
        startDate: '2026-11-25',
        endDate: '2026-11-26',
        totalDays: 2,
        isUnpaid: false,
        reason: 'medical details',
      },
    ])
    svc.getPeopleOverview.mockResolvedValue({
      rows: [
        {
          user: { id: 'u2', firstName: 'Bo', lastName: 'S' },
          daily: [{ date: '2026-11-25', benchHours: 4 }],
        },
        {
          user: { id: 'u3', firstName: 'Cy', lastName: 'T' },
          daily: [{ date: '2026-11-25', benchHours: 0 }],
        },
      ],
    })
    svc.attendanceHolidays.mockResolvedValue([
      { name: 'Local', date: '2026-11-25', days: 1, userIds: ['u9'] },
    ])
    const out = data(await getWhosOutTool.run({}, HR))
    expect(svc.listAllRequests).toHaveBeenCalledWith({
      status: 'APPROVED',
      from: '2026-11-25',
      to: '2026-11-25',
    })
    expect(svc.attendanceHolidays).toHaveBeenCalledWith(
      new Date('2026-11-25T00:00:00.000Z'),
      new Date('2026-11-26T00:00:00.000Z'),
    )
    expect(out.onBench).toEqual([
      { userId: 'u2', name: 'Bo S', days: [{ date: '2026-11-25', benchHours: 4 }] },
    ])
    expect(out.holidays).toEqual([
      { name: 'Local', date: '2026-11-25', days: 1, appliesToEveryone: false },
    ])
    expect(JSON.stringify(out)).not.toContain('medical details')
  })

  it('refuses a reversed range', async () => {
    expect(errorCode(await getWhosOutTool.run({ from: '2026-11-25', to: '2026-11-01' }, HR))).toBe(
      'invalid_input',
    )
  })
})
