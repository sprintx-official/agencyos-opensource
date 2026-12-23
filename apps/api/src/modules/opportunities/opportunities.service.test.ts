import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '../../shared/lib/prisma'
import { listOpportunities } from './opportunities.service'

vi.mock('../../shared/lib/prisma', () => ({
  prisma: {
    opportunity: {
      findMany: vi.fn(),
      count: vi.fn(),
    },
  },
}))

describe('listOpportunities', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(prisma.opportunity.findMany).mockResolvedValue([])
    vi.mocked(prisma.opportunity.count).mockResolvedValue(0)
  })

  it('filters opportunities by created date range', async () => {
    await listOpportunities({
      userId: 'user-1',
      role: 'OWNER',
      page: 1,
      limit: 20,
      from: '2026-07-01',
      to: '2026-07-31',
    } as Parameters<typeof listOpportunities>[0] & { from: string; to: string })

    expect(prisma.opportunity.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          AND: [
            { deletedAt: null },
            {
              createdAt: {
                gte: new Date('2026-07-01T00:00:00.000Z'),
                lte: new Date('2026-07-31T23:59:59.999Z'),
              },
            },
          ],
        },
      }),
    )
  })
})
