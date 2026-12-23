import { beforeEach, describe, expect, it, vi } from 'vitest'
import { listAttendanceTracking, updateAttendanceTracking } from '../attendance-tracking.service'
const mocks = vi.hoisted(() => ({
  findMany: vi.fn(),
  findFirst: vi.fn(),
  update: vi.fn(),
  log: vi.fn(),
  transaction: vi.fn(),
}))
vi.mock('../../../shared/lib/prisma', () => ({
  prisma: { user: { findMany: mocks.findMany }, $transaction: mocks.transaction },
}))
beforeEach(() => {
  vi.clearAllMocks()
  mocks.transaction.mockImplementation((fn) =>
    fn({
      user: { findFirst: mocks.findFirst, update: mocks.update },
      activityLog: { create: mocks.log },
    }),
  )
  mocks.findFirst.mockResolvedValue({ id: 'u1', attendanceTracked: true })
  mocks.update.mockResolvedValue({ id: 'u1', attendanceTracked: false })
})
describe('attendance reporting preferences', () => {
  it('lists all non-deleted staff, including excluded and inactive users for restoration', async () => {
    mocks.findMany.mockResolvedValue([])
    await listAttendanceTracking()
    expect(mocks.findMany.mock.calls[0][0].where).toEqual({
      deletedAt: null,
      role: { not: 'CLIENT' },
    })
    expect(mocks.findMany.mock.calls[0][0].select.attendanceTracked).toBe(true)
  })
  it('changes only the reporting flag and records who changed it', async () => {
    await updateAttendanceTracking('hr1', 'u1', false)
    expect(mocks.findFirst.mock.calls[0][0].where).toEqual({
      id: 'u1',
      deletedAt: null,
      role: { not: 'CLIENT' },
    })
    expect(mocks.update.mock.calls[0][0].data).toEqual({ attendanceTracked: false })
    expect(mocks.log).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: 'hr1',
        entityId: 'u1',
        metadata: { kind: 'attendance_tracking', before: true, after: false },
      }),
    })
  })
  it('does not mutate missing, client, or deleted targets', async () => {
    mocks.findFirst.mockResolvedValue(null)
    expect(await updateAttendanceTracking('hr1', 'u1', false)).toBeNull()
    expect(mocks.update).not.toHaveBeenCalled()
    expect(mocks.log).not.toHaveBeenCalled()
  })
  it('avoids audit noise for unchanged preferences', async () => {
    await updateAttendanceTracking('hr1', 'u1', true)
    expect(mocks.update).not.toHaveBeenCalled()
    expect(mocks.log).not.toHaveBeenCalled()
  })
})
