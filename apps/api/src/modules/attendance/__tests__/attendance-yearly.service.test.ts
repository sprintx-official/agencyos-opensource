import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getYearlyAttendance } from '../attendance-yearly.service'

const mocks = vi.hoisted(() => ({
  user: vi.fn(),
  records: vi.fn(),
  leaves: vi.fn(),
  holidays: vi.fn(),
}))
vi.mock('../../../shared/lib/prisma', () => ({
  prisma: {
    holiday: { findMany: mocks.holidays },
    user: { findFirst: mocks.user },
    attendanceRecord: { findMany: mocks.records },
    leaveRequest: { findMany: mocks.leaves },
  },
}))
beforeEach(() => {
  vi.clearAllMocks()
  mocks.user.mockResolvedValue({
    id: 'u1',
    firstName: 'A',
    lastName: 'B',
    avatarUrl: null,
    role: 'BUILDER',
    status: 'ACTIVE',
    shift: null,
    employeeHrProfile: null,
  })
  mocks.records.mockResolvedValue([])
  mocks.leaves.mockResolvedValue([])
  mocks.holidays.mockResolvedValue([])
})
describe('yearly report source', () => {
  it('reads only one employee and approved leaves overlapping the requested year', async () => {
    mocks.leaves.mockResolvedValue([
      {
        type: 'ANNUAL',
        kind: 'FULL_DAY',
        half: null,
        isUnpaid: false,
        reason: 'Holiday',
        startDate: new Date('2025-12-30'),
        endDate: new Date('2026-01-02'),
        shortStart: null,
        shortEnd: null,
      },
    ])
    const report = await getYearlyAttendance('u1', 2026)
    expect(mocks.user.mock.calls[0][0].where).toEqual({ id: 'u1', role: { not: 'CLIENT' } })
    expect(mocks.records.mock.calls[0][0].where).toEqual({
      userId: 'u1',
      date: { gte: new Date('2026-01-01'), lt: new Date('2027-01-01') },
    })
    expect(mocks.leaves.mock.calls[0][0].where).toEqual({
      userId: 'u1',
      status: 'APPROVED',
      startDate: { lt: new Date('2027-01-01') },
      endDate: { gte: new Date('2026-01-01') },
    })
    expect(report?.summary.annual).toBe(2)
    expect(report?.summary.absent).toBe(0)
    expect(report?.joiningDate).toBeNull()
  })
  it('returns no data when the member does not exist', async () => {
    mocks.user.mockResolvedValue(null)
    expect(await getYearlyAttendance('missing', 2026)).toBeNull()
    expect(mocks.records).not.toHaveBeenCalled()
    expect(mocks.leaves).not.toHaveBeenCalled()
  })
})
