import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '../../shared/lib/prisma'
import { findProjectForMemberManagement } from './projects.member-management'

vi.mock('../../shared/lib/prisma', () => ({
  prisma: {
    project: {
      findFirst: vi.fn(),
    },
  },
}))

describe('findProjectForMemberManagement', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('rejects clients', async () => {
    await expect(
      findProjectForMemberManagement('project-1', 'client-1', 'CLIENT'),
    ).resolves.toBeNull()
    expect(prisma.project.findFirst).not.toHaveBeenCalled()
  })

  it('lets owners manage any existing project', async () => {
    vi.mocked(prisma.project.findFirst).mockResolvedValue({ id: 'project-1' } as never)

    await expect(findProjectForMemberManagement('project-1', 'owner-1', 'OWNER')).resolves.toEqual({
      id: 'project-1',
    })
    expect(prisma.project.findFirst).toHaveBeenCalledWith({ where: { id: 'project-1' } })
  })

  it('scopes BD users like other project operations', async () => {
    vi.mocked(prisma.project.findFirst).mockResolvedValue(null as never)

    await findProjectForMemberManagement('project-1', 'bd-1', 'BD')

    expect(prisma.project.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'project-1',
        OR: [
          { createdById: 'bd-1' },
          { members: { some: { userId: 'bd-1' } } },
          {
            account: {
              OR: [{ createdById: 'bd-1' }, { assignments: { some: { userId: 'bd-1' } } }],
            },
          },
        ],
      },
    })
  })

  it('allows a lead builder on the project regardless of org role', async () => {
    vi.mocked(prisma.project.findFirst).mockResolvedValue({ id: 'project-1' } as never)

    await expect(
      findProjectForMemberManagement('project-1', 'lead-1', 'TEAM_LEAD'),
    ).resolves.toEqual({ id: 'project-1' })

    expect(prisma.project.findFirst).toHaveBeenCalledWith({
      where: { id: 'project-1', members: { some: { userId: 'lead-1', role: 'LEAD_BUILDER' } } },
    })
  })

  it('denies members who are not lead builders', async () => {
    vi.mocked(prisma.project.findFirst).mockResolvedValue(null as never)

    await expect(
      findProjectForMemberManagement('project-1', 'builder-1', 'BUILDER'),
    ).resolves.toBeNull()

    expect(prisma.project.findFirst).toHaveBeenCalledWith({
      where: { id: 'project-1', members: { some: { userId: 'builder-1', role: 'LEAD_BUILDER' } } },
    })
  })
})
