import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getMyMonth } from '../attendance.self.service'
const mocks = vi.hoisted(() => ({ records: vi.fn(), holidays: vi.fn() }))
vi.mock('../../../shared/lib/prisma', () => ({
  prisma: {
    attendanceRecord: { findMany: mocks.records },
    holiday: { findMany: mocks.holidays },
  },
}))
vi.mock('../attendance.service', () => ({
  attendanceRecordInclude: {},
  toDTO: (record: unknown) => record,
}))
beforeEach(() => vi.clearAllMocks())
describe('personal holiday summary', () => {
  it('reduces required days and prevents full no-show penalties on paid holidays', async () => {
    mocks.records.mockResolvedValue(
      ['2026-11-02', '2026-11-03'].map((date) => ({
        date: new Date(date),
        status: 'NO_SHOW',
        isLate: false,
        leaveReason: null,
      })),
    )
    mocks.holidays.mockResolvedValue([
      { id: 'h1', name: 'Tour', date: new Date('2026-11-02'), days: 1, userIds: [] },
      { id: 'h2', name: 'Recovery', date: new Date('2026-11-03'), days: 0.5, userIds: [] },
    ])
    expect((await getMyMonth('u1', '2026-11')).stats).toMatchObject({
      noShow: 0.5,
      workingDays: 19.5,
    })
  })
})
