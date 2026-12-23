import { describe, expect, it, vi } from 'vitest'

vi.mock('../../../shared/lib/prisma', () => ({
  prisma: {
    leaveRequest: { findUnique: vi.fn() },
    activityLog: { findMany: vi.fn() },
    user: { findMany: vi.fn() },
  },
}))
import { prisma } from '../../../shared/lib/prisma'
import { getLeaveDetails, leaveChanges } from '../leave-history'

describe('leave history', () => {
  it('normalizes dates and decimals and records only meaningful changes', () => {
    const before = {
      reason: 'Before',
      startDate: new Date('2026-10-01'),
      totalDays: { toString: () => '1.00' },
    }
    const after = {
      reason: 'After',
      startDate: new Date('2026-10-01'),
      totalDays: { toString: () => '1' },
    }
    expect(leaveChanges(before, after)).toEqual([
      { field: 'reason', before: 'Before', after: 'After' },
    ])
  })
  it('returns not found without reading unrelated logs', async () => {
    vi.mocked(prisma.leaveRequest.findUnique).mockResolvedValue(null)
    await expect(getLeaveDetails('missing')).rejects.toMatchObject({ code: 'NOT_FOUND' })
    expect(prisma.activityLog.findMany).not.toHaveBeenCalled()
  })
})

describe('recorded leave details', () => {
  it('scopes activity to the request and preserves missing historical diffs', async () => {
    vi.mocked(prisma.leaveRequest.findUnique).mockResolvedValue({
      id: 'leave-1',
      userId: 'employee-1',
      user: { firstName: 'Ada', lastName: 'Lovelace' },
      approver: null,
      managerApprovedBy: null,
      type: 'ANNUAL',
      kind: 'FULL_DAY',
      half: null,
      startDate: new Date('2026-10-01'),
      endDate: new Date('2026-10-01'),
      totalDays: 1,
      status: 'PENDING',
      managerUserId: null,
      managerApprovedAt: null,
      createdAt: new Date('2026-09-30T09:00:00Z'),
    } as never)
    vi.mocked(prisma.activityLog.findMany).mockResolvedValue([
      {
        id: 'old',
        userId: 'hr-1',
        user: { firstName: 'Grace', lastName: 'Hopper' },
        createdAt: new Date('2026-10-01T09:00:00Z'),
        description: 'Updated approved leave',
        metadata: { kind: 'leave', requestId: 'leave-1' },
      },
      {
        id: 'new',
        userId: 'hr-1',
        user: { firstName: 'Grace', lastName: 'Hopper' },
        createdAt: new Date('2026-10-02T09:00:00Z'),
        description: 'Updated approved leave',
        metadata: {
          kind: 'leave',
          requestId: 'leave-1',
          changes: [
            { field: 'reason', before: 'Original', after: 'Changed' },
            { field: 'approverId', before: null, after: 'hr-1' },
          ],
        },
      },
    ] as never)
    vi.mocked(prisma.user.findMany).mockResolvedValue([
      { id: 'hr-1', firstName: 'Grace', lastName: 'Hopper' },
    ] as never)
    const result = await getLeaveDetails('leave-1')
    expect(result.actorNames).toEqual({ 'hr-1': 'Grace Hopper' })
    expect(prisma.user.findMany).toHaveBeenCalledWith({
      where: { id: { in: ['hr-1'] } },
      select: { id: true, firstName: true, lastName: true },
    })
    expect(result.history[0]).toMatchObject({
      actorName: 'Grace Hopper',
      changes: null,
      createdAt: '2026-10-01T09:00:00.000Z',
    })
    expect(result.history[1].changes).toEqual([
      { field: 'reason', before: 'Original', after: 'Changed' },
      { field: 'approverId', before: null, after: 'hr-1' },
    ])
    expect(prisma.activityLog.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          entityType: 'USER',
          entityId: 'employee-1',
          AND: [
            { metadata: { path: ['kind'], equals: 'leave' } },
            { metadata: { path: ['requestId'], equals: 'leave-1' } },
          ],
        },
      }),
    )
  })
})
