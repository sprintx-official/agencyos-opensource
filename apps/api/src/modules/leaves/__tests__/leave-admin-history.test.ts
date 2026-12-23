import { describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  tx: {
    leaveRequest: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
      findUniqueOrThrow: vi.fn(),
    },
    attendanceRecord: { findMany: vi.fn() },
    activityLog: { create: vi.fn() },
  },
}))
vi.mock('../../../shared/lib/prisma', () => ({
  prisma: { $transaction: async (run: (tx: typeof mocks.tx) => unknown) => run(mocks.tx) },
}))
vi.mock('../leaves.policy', () => ({
  parseLeaveDate: (date: string) => new Date(`${date}T00:00:00Z`),
  normalizeShortPolicy: async () => ({
    kind: 'SHORT',
    half: null,
    shortStart: '10:00',
    shortEnd: '11:00',
  }),
  totalDaysForKind: () => 0,
}))
import { updateApprovedLeave } from '../leaves.admin-approved.service'

describe('administrative leave edit history', () => {
  it('keeps the original approval and records the editor and actual field diffs in the transaction', async () => {
    const original = {
      id: 'leave-1',
      userId: 'employee-1',
      type: null,
      kind: 'SHORT',
      half: null,
      status: 'APPROVED',
      startDate: new Date('2026-10-01'),
      endDate: new Date('2026-10-01'),
      shortStart: '10:00',
      shortEnd: '11:00',
      totalDays: 0,
      isUnpaid: false,
      reason: 'Original reason',
      approverId: 'original-hr',
      decidedAt: new Date('2026-09-30T09:00:00Z'),
      managerApprovedAt: null,
      createdAt: new Date('2026-09-30T08:00:00Z'),
    }
    mocks.tx.leaveRequest.findUnique.mockResolvedValue(original)
    mocks.tx.leaveRequest.findFirst.mockResolvedValue(null)
    mocks.tx.attendanceRecord.findMany.mockResolvedValue([])
    const updated = { ...original, reason: 'Corrected reason' }
    mocks.tx.leaveRequest.update.mockResolvedValue(updated)
    mocks.tx.leaveRequest.findUniqueOrThrow.mockResolvedValue({
      ...updated,
      user: { firstName: 'Employee', lastName: 'Name' },
      approver: { firstName: 'Original', lastName: 'HR' },
      managerApprovedBy: null,
    })
    const result = await updateApprovedLeave('editor-hr', 'leave-1', {
      userId: 'employee-1',
      type: 'ANNUAL',
      kind: 'SHORT',
      startDate: '2026-10-01',
      endDate: '2026-10-01',
      shortStart: '10:00',
      shortEnd: '11:00',
      reason: 'Corrected reason',
    })
    const update = mocks.tx.leaveRequest.update.mock.calls[0][0]
    expect(update.data).not.toHaveProperty('approverId')
    expect(update.data).not.toHaveProperty('decidedAt')
    expect(result.approverId).toBe('original-hr')
    expect(result.decidedAt).toBe('2026-09-30T09:00:00.000Z')
    expect(mocks.tx.activityLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: 'editor-hr',
        action: 'UPDATED',
        metadata: expect.objectContaining({
          requestId: 'leave-1',
          changes: [{ field: 'reason', before: 'Original reason', after: 'Corrected reason' }],
        }),
      }),
    })
  })
})
