import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '../../shared/lib/prisma'
import { listProjectOptions } from './projects.options'

vi.mock('../../shared/lib/prisma', () => ({
  prisma: {
    project: {
      findMany: vi.fn(),
    },
  },
}))

describe('listProjectOptions', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('selects account ids for project/client dropdown pairing', async () => {
    vi.mocked(prisma.project.findMany).mockResolvedValue([
      { id: 'project-1', name: 'Website Relaunch', accountId: 'account-1' },
    ] as never)

    await expect(listProjectOptions({ userId: 'owner-1', role: 'OWNER' })).resolves.toEqual([
      { id: 'project-1', name: 'Website Relaunch', accountId: 'account-1' },
    ])

    expect(prisma.project.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        select: { id: true, name: true, accountId: true },
      }),
    )
  })

  it('scopes builders to projects they belong to', async () => {
    vi.mocked(prisma.project.findMany).mockResolvedValue([] as never)

    await listProjectOptions({ userId: 'builder-1', role: 'BUILDER' })

    expect(prisma.project.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          members: { some: { userId: 'builder-1' } },
        }),
      }),
    )
  })
})
