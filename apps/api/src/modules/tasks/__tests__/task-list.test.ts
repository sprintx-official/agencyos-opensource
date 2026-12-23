import { beforeEach, describe, expect, it, vi } from 'vitest'
import { listTasks } from '../task-list.service'

const mocks = vi.hoisted(() => ({
  relevance: vi.fn(),
  findMany: vi.fn(),
  count: vi.fn(),
}))
vi.mock('../task-relevance', () => ({ listTasksByRelevance: mocks.relevance }))
vi.mock('../../../shared/lib/prisma', () => ({
  prisma: { task: { findMany: mocks.findMany, count: mocks.count } },
}))

describe('task list sort selection', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mocks.relevance.mockResolvedValue({ tasks: [{ id: 'active' }], total: 8 })
    mocks.findMany.mockResolvedValue([{ id: 'manual' }])
    mocks.count.mockResolvedValue(8)
  })

  it('defaults to relevance before pagination and keeps project/assignee filters', async () => {
    const result = await listTasks(
      { userId: 'owner', role: 'OWNER' },
      {
        projectId: 'project',
        assignedToId: 'builder',
        page: 2,
        limit: 3,
      },
    )
    expect(mocks.relevance).toHaveBeenCalledWith(
      expect.objectContaining({
        deletedAt: null,
        projectId: 'project',
        assignedToId: 'builder',
      }),
      3,
      3,
    )
    expect(result).toEqual({
      tasks: [{ id: 'active' }],
      pagination: {
        page: 2,
        limit: 3,
        total: 8,
        totalPages: 3,
      },
    })
    expect(mocks.findMany).not.toHaveBeenCalled()
  })

  it('preserves explicit column sorting', async () => {
    await listTasks({ userId: 'owner', role: 'OWNER' }, { sortBy: 'dueDate', sortOrder: 'asc' })
    expect(mocks.relevance).not.toHaveBeenCalled()
    expect(mocks.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: [{ dueDate: 'asc' }, { createdAt: 'desc' }, { id: 'asc' }],
        skip: 0,
        take: 500,
      }),
    )
  })
})
