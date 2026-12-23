import { describe, expect, it, vi } from 'vitest'

const database = vi.hoisted(() => ({ findMany: vi.fn() }))
vi.mock('../../shared/lib/prisma', () => ({ prisma: { projectRepository: database } }))

import { planRepositoryContext } from './repository-context-plan'

describe('repository turn scope', () => {
  it.each([
    'do we have git repo link ?',
    'Validate the implementation',
    'Give me a project update',
  ])('does not access repositories before tool selection: %s', async (prompt) => {
    const plan = await planRepositoryContext({
      projectIds: ['project-1'],
      prompt,
      actorUserId: 'member-1',
      agent: 'GHAZI',
      referenceContext: 'Earlier: inspect all source files',
    })
    expect(plan.mode).toBe('none')
    expect(plan.requests).toEqual([])
    expect(plan.toolSelection).toEqual({ projectIds: ['project-1'], userRequest: prompt })
    expect(database.findMany).not.toHaveBeenCalled()
  })
})
