import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '../../shared/lib/prisma'
import { listAccountOptions } from './accounts.service'

vi.mock('../../shared/lib/prisma', () => ({
  prisma: {
    account: {
      findMany: vi.fn(),
    },
  },
}))

describe('listAccountOptions', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('scopes builders to member-project accounts and non-project assigned tasks', async () => {
    vi.mocked(prisma.account.findMany).mockResolvedValue([] as never)

    await listAccountOptions({ userId: 'builder-1', role: 'BUILDER' })

    expect(prisma.account.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          OR: expect.arrayContaining([
            {
              projects: {
                some: expect.objectContaining({
                  deletedAt: null,
                  members: { some: { userId: 'builder-1' } },
                }),
              },
            },
            {
              tasks: {
                some: expect.objectContaining({
                  deletedAt: null,
                  projectId: null,
                  OR: expect.any(Array),
                }),
              },
            },
          ]),
        }),
      }),
    )
  })
})
