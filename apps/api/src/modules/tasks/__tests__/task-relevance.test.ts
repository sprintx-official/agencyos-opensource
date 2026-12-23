import { beforeEach, describe, expect, it, vi } from 'vitest'
import { listTasksByRelevance } from '../task-relevance'

const { count, findMany } = vi.hoisted(() => ({ count: vi.fn(), findMany: vi.fn() }))
vi.mock('../../../shared/lib/prisma', () => ({ prisma: { task: { count, findMany } } }))

describe('task relevance pagination', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    count.mockResolvedValueOnce(2).mockResolvedValueOnce(2).mockResolvedValueOnce(3)
    findMany
      .mockResolvedValueOnce([{ id: 'active-last' }])
      .mockResolvedValueOnce([{ id: 'todo-first' }, { id: 'todo-last' }])
      .mockResolvedValueOnce([{ id: 'done-newest' }])
  })

  it('selects a page across relevance groups while preserving incoming filters', async () => {
    const where = { deletedAt: null, projectId: 'project', status: 'IN_PROGRESS' as const }
    const result = await listTasksByRelevance(where, 1, 4)
    expect(result).toEqual({
      tasks: [
        { id: 'active-last' },
        { id: 'todo-first' },
        { id: 'todo-last' },
        { id: 'done-newest' },
      ],
      total: 7,
    })
    const calls = findMany.mock.calls.map(([args]) => args)
    expect(calls.map(({ skip, take }) => ({ skip, take }))).toEqual([
      { skip: 1, take: 1 },
      { skip: 0, take: 2 },
      { skip: 0, take: 1 },
    ])
    expect(calls[0].where).toEqual({
      AND: [where, { status: { in: ['IN_PROGRESS', 'IN_REVIEW'] } }],
    })
    expect(calls[1].where).toEqual({ AND: [where, { status: { in: ['TODO'] } }] })
    expect(calls[0].orderBy[0]).toEqual({ dueDate: { sort: 'asc', nulls: 'last' } })
    expect(calls[2].orderBy[0]).toEqual({ completedAt: { sort: 'desc', nulls: 'last' } })
  })

  it('skips entire earlier groups when requesting a later page', async () => {
    await listTasksByRelevance({}, 5, 2)
    expect(findMany).toHaveBeenCalledTimes(1)
    expect(findMany.mock.calls[0][0]).toMatchObject({
      where: { AND: [{}, { status: { in: ['DONE'] } }] },
      skip: 1,
      take: 2,
    })
  })

  it('does not fetch tasks for an out-of-range page', async () => {
    expect(await listTasksByRelevance({}, 20, 5)).toEqual({ tasks: [], total: 7 })
    expect(findMany).not.toHaveBeenCalled()
  })
})
