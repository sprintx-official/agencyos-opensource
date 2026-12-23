import { beforeEach, describe, expect, it, vi } from 'vitest'

const prisma = vi.hoisted(() => ({
  project: { findFirst: vi.fn() },
  projectMember: { findMany: vi.fn() },
}))

vi.mock('../../../shared/lib/prisma', () => ({ prisma }))
vi.mock('../mcp.audit', () => ({ writeAuditLog: vi.fn() }))

import { getProjectMembersTool } from './get-project-members'

const projectId = '00000000-0000-4000-8000-000000000061'

function ctx(role: string) {
  return { patId: 'pat-1', userId: 'user-1', role, scopes: ['bd:read'] }
}

beforeEach(() => {
  vi.clearAllMocks()
  prisma.projectMember.findMany.mockResolvedValue([])
})

describe('get_project_members project scope', () => {
  it.each(['BUILDER', 'TEAM_LEAD'])(
    '%s only reaches projects they are a member of',
    async (role) => {
      prisma.project.findFirst.mockResolvedValue(null)
      const result = await getProjectMembersTool.run({ projectId }, ctx(role))
      expect((result as { error: { code: string } }).error.code).toBe('not_found')
      expect(prisma.project.findFirst.mock.calls[0][0].where).toEqual(
        expect.objectContaining({ id: projectId, members: { some: { userId: 'user-1' } } }),
      )
      expect(prisma.projectMember.findMany).not.toHaveBeenCalled()
    },
  )

  it('BD_MANAGER keeps its all-projects scope', async () => {
    prisma.project.findFirst.mockResolvedValue({ id: projectId, name: 'P' })
    const result = await getProjectMembersTool.run({ projectId }, ctx('BD_MANAGER'))
    expect(result.ok).toBe(true)
    expect(prisma.project.findFirst.mock.calls[0][0].where).not.toHaveProperty('members')
  })
})
