import { beforeEach, expect, it, vi } from 'vitest'
import { getTeamMonthly } from '../attendance.team.service'
const mocks = vi.hoisted(() => ({
  users: vi.fn(),
  records: vi.fn(),
  leaves: vi.fn(),
  holidays: vi.fn(),
}))
vi.mock('../../../shared/lib/prisma', () => ({
  prisma: {
    user: { findMany: mocks.users },
    attendanceRecord: { findMany: mocks.records },
    leaveRequest: { findMany: mocks.leaves },
    holiday: { findMany: mocks.holidays },
  },
}))
vi.mock('../attendance.service', () => ({
  attendanceRecordInclude: {},
  todayLocalDate: () => new Date('2026-11-01'),
  toDTO: (value: unknown) => value,
}))
beforeEach(() => {
  vi.clearAllMocks()
  mocks.users.mockResolvedValue([
    {
      id: 'u1',
      firstName: 'Sara',
      lastName: 'Kerr',
      role: 'BUILDER',
      status: 'ACTIVE',
      shift: { id: 's1', startTime: '11:00', endTime: '20:00', workingDays: [1, 2, 3, 4, 5] },
      employeeHrProfile: { employeeCode: 'SPX014' },
    },
  ])
  mocks.records.mockResolvedValue([])
  mocks.holidays.mockResolvedValue([])
  mocks.leaves.mockResolvedValue([
    {
      userId: 'u1',
      type: 'CASUAL',
      kind: 'HALF_DAY',
      half: 'FIRST',
      isUnpaid: false,
      reason: 'Appointment',
      startDate: new Date('2026-10-01'),
      endDate: new Date('2026-10-01'),
      shortStart: null,
      shortEnd: null,
    },
  ])
})
it('loads approved overlapping leaves for the authorized roster and includes HR employee codes', async () => {
  const report = await getTeamMonthly('2026-10', ['u1'])
  expect(mocks.leaves.mock.calls[0][0].where).toEqual({
    userId: { in: ['u1'] },
    status: 'APPROVED',
    startDate: { lt: new Date('2026-11-01') },
    endDate: { gte: new Date('2026-10-01') },
  })
  expect(report.users[0].employeeCode).toBe('SPX014')
  expect(report.users[0].heatmap[0].leave).toMatchObject({ kind: 'HALF_DAY', type: 'CASUAL' })
  expect(report.users[0].summary.leaves.casual).toBe(0.5)
})
