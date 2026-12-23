import { beforeEach, describe, expect, it, vi } from 'vitest'
import { attendanceHolidays, holidaysForUser } from '../attendance-holidays.service'
const mocks = vi.hoisted(() => ({ findMany: vi.fn() }))
vi.mock('../../../shared/lib/prisma', () => ({
  prisma: { holiday: { findMany: mocks.findMany } },
}))
beforeEach(() => vi.clearAllMocks())
describe('holiday recipients', () => {
  it('limits employee reports to company-wide holidays or their own grants', async () => {
    mocks.findMany.mockResolvedValue([
      { id: 'h1', name: 'Tour', date: new Date('2026-11-02'), days: 0.5, userIds: ['u1'] },
    ])
    const start = new Date('2026-01-01'),
      end = new Date('2027-01-01')
    expect(await attendanceHolidays(start, end, 'u1')).toMatchObject([
      { date: '2026-11-02', days: 0.5 },
    ])
    expect(mocks.findMany.mock.calls[0][0].where).toEqual({
      date: { gte: start, lt: end },
      OR: [{ userIds: { isEmpty: true } }, { userIds: { has: 'u1' } }],
    })
  })
  it('does not give selected-employee holidays to other members', () => {
    const holidays = [
      { id: 'global', name: 'Company day', date: '2026-11-01', days: 1 as const, userIds: [] },
      { id: 'selected', name: 'Tour', date: '2026-11-02', days: 0.5 as const, userIds: ['u1'] },
    ]
    expect(holidaysForUser(holidays, 'u2').map((holiday) => holiday.id)).toEqual(['global'])
    expect(holidaysForUser(holidays, 'u1')).toHaveLength(2)
  })
})
