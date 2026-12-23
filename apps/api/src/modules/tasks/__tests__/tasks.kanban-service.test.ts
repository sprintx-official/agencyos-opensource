import { beforeEach, describe, expect, it, vi } from 'vitest'

const prismaMock = vi.hoisted(() => ({
  task: {
    findMany: vi.fn(),
    count: vi.fn(),
  },
}))

const teamAccessMock = vi.hoisted(() => ({
  teamLedAssigneeWhere: vi.fn((userId: string) => ({
    assignedTo: {
      teamMemberships: {
        some: {
          team: { teamLeadId: userId, deletedAt: null },
        },
      },
    },
  })),
}))

vi.mock('../../../shared/lib/prisma', () => ({
  prisma: prismaMock,
}))

vi.mock('../../../shared/lib/team-access', () => ({
  isTeamLeadOfUser: vi.fn(),
  teamLedAssigneeWhere: teamAccessMock.teamLedAssigneeWhere,
}))

import { listKanbanTasks } from '../tasks.kanban-service'

describe('kanban task queries', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    prismaMock.task.findMany.mockResolvedValue([])
    prismaMock.task.count.mockResolvedValue(0)
  })

  it('passes backend sort order to each kanban column query', async () => {
    await listKanbanTasks(
      { userId: 'builder-1', role: 'BUILDER' },
      {
        columns: ['TODO'],
        sortBy: 'updatedAt',
        sortOrder: 'desc',
      },
    )

    expect(prismaMock.task.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: [{ updatedAt: 'desc' }, { createdAt: 'desc' }, { id: 'asc' }],
      }),
    )
  })
})
