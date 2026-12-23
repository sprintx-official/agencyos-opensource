import { beforeEach, describe, expect, it, vi } from 'vitest'
import { listBlockerQuerySchema } from '@agencyos/validation'
import { prisma } from '../../shared/lib/prisma'
import { getBlockerStats, listBlockers } from './blockers.service'

vi.mock('../../shared/lib/prisma', () => ({
  prisma: {
    blocker: { findMany: vi.fn(), count: vi.fn() },
  },
}))

const findManyMock = vi.mocked(prisma.blocker.findMany)
const countMock = vi.mocked(prisma.blocker.count)

const clientCtx = { userId: 'u1', role: 'CLIENT', clientProjectIds: ['allowed-1'] }

function whereOf() {
  return (findManyMock.mock.calls[0]![0] as { where: { AND: unknown[] } }).where
}

beforeEach(() => {
  vi.resetAllMocks()
  findManyMock.mockResolvedValue([])
  countMock.mockResolvedValue(0)
})

describe('blocker access scoping (BOLA)', () => {
  it('getBlockerStats keeps client project scope when a foreign projectId is passed', async () => {
    await getBlockerStats(clientCtx as never, { projectId: 'foreign-9' })
    const where = whereOf()
    expect(where.AND).toContainEqual({ deletedAt: null, projectId: { in: ['allowed-1'] } })
    expect(where.AND).toContainEqual(expect.objectContaining({ projectId: 'foreign-9' }))
  })

  it('listBlockers keeps client project scope when a foreign projectId is passed', async () => {
    await listBlockers(clientCtx as never, { projectId: 'foreign-9' } as never)
    const where = whereOf()
    expect(where.AND).toContainEqual({ deletedAt: null, projectId: { in: ['allowed-1'] } })
    expect(where.AND).toContainEqual({ projectId: 'foreign-9' })
  })
})

describe('blocker list sorting', () => {
  it('accepts updatedAt sorting and rejects unsupported fields', () => {
    expect(
      listBlockerQuerySchema.safeParse({
        projectId: '00000000-0000-4000-8000-000000000001',
        sortBy: 'updatedAt',
        sortOrder: 'desc',
      }).success,
    ).toBe(true)
    expect(listBlockerQuerySchema.safeParse({ sortBy: 'title' }).success).toBe(false)
  })

  it('returns the requested page ordered by the latest update', async () => {
    countMock.mockResolvedValue(45)

    const result = await listBlockers(
      clientCtx as never,
      {
        projectId: 'allowed-1',
        page: 2,
        limit: 20,
        sortBy: 'updatedAt',
        sortOrder: 'desc',
      } as never,
    )

    expect(findManyMock).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: [{ updatedAt: 'desc' }, { createdAt: 'desc' }, { id: 'asc' }],
        skip: 20,
        take: 20,
      }),
    )
    expect(result.pagination).toEqual({ page: 2, limit: 20, total: 45, totalPages: 3 })
  })
})
