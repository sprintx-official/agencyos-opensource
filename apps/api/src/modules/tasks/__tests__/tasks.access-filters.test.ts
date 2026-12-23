import { describe, expect, it, vi } from 'vitest'

vi.mock('../../../shared/lib/prisma', () => ({ prisma: {} }))
import { activeProjectTaskFilter, taskAccessFilter } from '../tasks.service'

describe('task access filters', () => {
  it('limits builders to member projects for project-scoped tasks', () => {
    expect(taskAccessFilter('builder-1', 'BUILDER')).toEqual({
      OR: [
        { project: { members: { some: { userId: 'builder-1' } } } },
        {
          projectId: null,
          OR: [
            { assignedToId: 'builder-1' },
            { assignedById: 'builder-1' },
            {
              assignedTo: {
                teamMemberships: {
                  some: {
                    team: { teamLeadId: 'builder-1', deletedAt: null },
                  },
                },
              },
            },
          ],
        },
      ],
    })
  })

  it('lets HR read all tasks for time-log management', () => {
    expect(taskAccessFilter('hr-1', 'HR')).toEqual({})
  })

  it('excludes tasks whose linked project is soft-deleted', () => {
    expect(activeProjectTaskFilter()).toEqual({
      OR: [{ projectId: null }, { project: { is: { deletedAt: null } } }],
    })
  })
})
