import { beforeEach, expect, it, vi } from 'vitest'
import { getTeamDaily, getTeamWeekly, getTeamMonthly } from '../attendance.team.service'
const mocks = vi.hoisted(() => ({
  users: vi.fn(),
  records: vi.fn(),
  holidays: vi.fn(),
  leaves: vi.fn(),
}))
vi.mock('../../../shared/lib/prisma', () => ({
  prisma: {
    user: { findMany: mocks.users },
    attendanceRecord: { findMany: mocks.records },
    holiday: { findMany: mocks.holidays },
    leaveRequest: { findMany: mocks.leaves },
  },
}))
vi.mock('../attendance.service', () => ({
  attendanceRecordInclude: {},
  todayLocalDate: () => new Date('2026-10-31'),
  toDTO: (record: unknown) => record,
}))
beforeEach(() => {
  vi.clearAllMocks()
  for (const fn of Object.values(mocks)) fn.mockResolvedValue([])
})
it.each(['daily', 'weekly', 'monthly'])(
  'filters untracked people from %s rosters even when specific user IDs are requested',
  async (kind) => {
    if (kind === 'daily') await getTeamDaily('2026-10-01', ['u1'])
    if (kind === 'weekly') await getTeamWeekly('2026-10-01', ['u1'])
    if (kind === 'monthly') await getTeamMonthly('2026-10', ['u1'])
    expect(mocks.users.mock.calls[0][0].where).toMatchObject({
      attendanceTracked: true,
      deletedAt: null,
      id: { in: ['u1'] },
      status: 'ACTIVE',
    })
  },
)
