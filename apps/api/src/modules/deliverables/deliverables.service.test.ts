import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '../../shared/lib/prisma'
import * as deliverablesService from './deliverables.service'

vi.mock('../../shared/lib/prisma', () => ({
  prisma: {
    deliverable: { findMany: vi.fn(), count: vi.fn() },
  },
}))

const findManyMock = vi.mocked(prisma.deliverable.findMany)
const countMock = vi.mocked(prisma.deliverable.count)

beforeEach(() => {
  vi.resetAllMocks()
  findManyMock.mockResolvedValue([])
  countMock.mockResolvedValue(0)
})

describe('project deliverable pagination', () => {
  it('returns the requested page ordered by the latest update', async () => {
    const listDeliverablesPage = (
      deliverablesService as unknown as {
        listDeliverablesPage?: (
          projectId: string,
          filters: { page: number; limit: number; sortBy: string; sortOrder: string },
        ) => Promise<{
          deliverables: unknown[]
          pagination: { page: number; limit: number; total: number; totalPages: number }
        }>
      }
    ).listDeliverablesPage

    expect(listDeliverablesPage).toBeTypeOf('function')
    if (!listDeliverablesPage) return

    countMock.mockResolvedValue(45)
    const result = await listDeliverablesPage('project-1', {
      page: 2,
      limit: 20,
      sortBy: 'updatedAt',
      sortOrder: 'desc',
    })

    expect(findManyMock).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { projectId: 'project-1', deletedAt: null },
        orderBy: [{ updatedAt: 'desc' }, { createdAt: 'desc' }, { id: 'asc' }],
        skip: 20,
        take: 20,
      }),
    )
    expect(result.pagination).toEqual({ page: 2, limit: 20, total: 45, totalPages: 3 })
  })
})
