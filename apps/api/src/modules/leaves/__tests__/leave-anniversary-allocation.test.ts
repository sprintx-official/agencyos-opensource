import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  listAnniversaryAllocations,
  periodForLeave,
  upsertAnniversaryAllocation,
} from '../leave-anniversary-allocation'

const db = vi.hoisted(() => ({
  employeeHrProfile: { findUnique: vi.fn() },
  anniversaryLeaveAllocation: { findMany: vi.fn(), upsert: vi.fn() },
  leaveRequest: { findMany: vi.fn() },
  leaveDeduction: { groupBy: vi.fn() },
}))
vi.mock('../../../shared/lib/prisma', () => ({
  prisma: { ...db, $transaction: (run: (client: typeof db) => unknown) => run(db) },
}))

const userId = 'employee'
const start = new Date('2025-08-19')
const end = new Date('2026-08-19')

beforeEach(() => {
  vi.resetAllMocks()
  db.employeeHrProfile.findUnique.mockResolvedValue({ joiningDate: new Date('2024-08-19') })
  db.anniversaryLeaveAllocation.findMany.mockResolvedValue([])
  db.leaveRequest.findMany.mockResolvedValue([])
  db.leaveDeduction.groupBy.mockResolvedValue([])
})

describe('anniversary allocations', () => {
  it('looks up only the exact period, leaving an unopened period at zero entitlement', async () => {
    const result = await listAnniversaryAllocations(userId, new Date('2026-01-01'))
    expect(result.periodStart).toBe('2025-08-19')
    expect(result.nextPeriodStart).toBe('2026-08-19')
    expect(result.allocations.find((row) => row.type === 'ANNUAL')?.totalDays).toBe(0)
    expect(db.anniversaryLeaveAllocation.findMany).toHaveBeenCalledWith({
      where: { userId, periodStart: start },
    })
    expect(db.leaveRequest.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ startDate: { lt: end }, endDate: { gte: start } }),
      }),
    )
  })

  it('checks the joining date and accepts December to January inside one anniversary period', async () => {
    vi.stubEnv('LEAVE_ANNIVERSARY_ENABLED', 'true')
    try {
      const period = await periodForLeave(
        db as never,
        userId,
        new Date('2025-12-31'),
        new Date('2026-01-01'),
      )
      expect(period).toEqual({ start, end })
      await expect(
        periodForLeave(db as never, userId, new Date('2026-08-18'), end),
      ).rejects.toMatchObject({ code: 'YEAR_CROSSING' })
    } finally {
      vi.unstubAllEnvs()
    }
  })

  it('rejects saves against a stale period start after a joining date correction', async () => {
    await expect(
      upsertAnniversaryAllocation({
        userId,
        periodStart: '2025-08-20',
        type: 'ANNUAL',
        totalDays: 12,
      }),
    ).rejects.toMatchObject({ code: 'INVALID_PERIOD_START' })
    expect(db.anniversaryLeaveAllocation.upsert).not.toHaveBeenCalled()
  })
})
