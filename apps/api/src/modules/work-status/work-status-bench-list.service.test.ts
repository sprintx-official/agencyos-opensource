import { beforeEach, describe, expect, it, vi } from 'vitest'

const prisma = vi.hoisted(() => ({
  benchRequest: { count: vi.fn(), findMany: vi.fn() },
}))

vi.mock('../../shared/lib/prisma', () => ({ prisma }))

import { listBenchRequests } from './work-status-bench-list.service'

beforeEach(() => {
  prisma.benchRequest.count.mockReset().mockResolvedValue(0)
  prisma.benchRequest.findMany.mockReset().mockResolvedValue([])
})

describe('listBenchRequests', () => {
  it('builds the where clause from the filters', async () => {
    await listBenchRequests({
      status: 'PENDING',
      userId: 'u1',
      from: '2026-11-01',
      to: '2026-11-30',
      limit: 25,
    })
    const where = {
      status: 'PENDING',
      userId: 'u1',
      date: {
        gte: new Date('2026-11-01T00:00:00.000Z'),
        lte: new Date('2026-11-30T00:00:00.000Z'),
      },
    }
    expect(prisma.benchRequest.count).toHaveBeenCalledWith({ where })
    expect(prisma.benchRequest.findMany.mock.calls[0][0]).toMatchObject({
      where,
      take: 25,
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
    })
  })

  it('reads everything when no filter is set', async () => {
    await listBenchRequests({ limit: 10 })
    expect(prisma.benchRequest.count).toHaveBeenCalledWith({ where: {} })
  })

  it('maps rows to plain dates and numeric hours', async () => {
    prisma.benchRequest.count.mockResolvedValue(1)
    prisma.benchRequest.findMany.mockResolvedValue([
      {
        id: 'b1',
        date: new Date('2026-11-24T00:00:00.000Z'),
        hours: { toString: () => '3.5', valueOf: () => 3.5 },
        reason: 'NO_ASSIGNED_WORK',
        note: null,
        status: 'APPROVED',
        reviewNote: 'ok',
        reviewedAt: new Date('2026-11-24T10:00:00.000Z'),
        createdAt: new Date('2026-11-24T09:00:00.000Z'),
        user: { id: 'u1', firstName: 'Amy', lastName: 'R' },
        reviewedBy: null,
      },
    ])
    const { items, totalCount } = await listBenchRequests({ limit: 10 })
    expect(totalCount).toBe(1)
    expect(items[0]).toMatchObject({
      date: '2026-11-24',
      hours: 3.5,
      reviewedAt: '2026-11-24T10:00:00.000Z',
      reviewedBy: null,
    })
  })
})
