import { beforeEach, describe, expect, it, vi } from 'vitest'

const db = vi.hoisted(() => ({
  account: { findFirst: vi.fn() },
  project: { findFirst: vi.fn(), findUnique: vi.fn() },
  projectMember: { findUnique: vi.fn() },
  vaultEnvironment: { create: vi.fn(), findFirst: vi.fn() },
}))
vi.mock('../../shared/lib/prisma', () => ({ prisma: db }))
import { buildVisibilityClause, createEnvironment } from './vault.service'

const manager = { userId: 'manager', role: 'BD_MANAGER' }

describe('BD Manager vault access', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    db.account.findFirst.mockImplementation(({ where }) => (where.OR ? null : { id: 'account' }))
    db.vaultEnvironment.create.mockResolvedValue({ id: 'env' })
    db.vaultEnvironment.findFirst.mockResolvedValue({
      id: 'env',
      createdById: 'manager',
      shares: [],
      _count: { credentials: 0 },
    })
  })

  it('can see member-shared environments while private environments need a share', () => {
    expect(buildVisibilityClause(manager)).toEqual({
      OR: [
        { createdById: 'manager' },
        { shares: { some: { userId: 'manager' } } },
        { shareWithAllMembers: true, account: { deletedAt: null } },
      ],
    })
  })

  it('can create an environment in an unassigned account', async () => {
    await expect(
      createEnvironment(manager, { accountId: 'account', name: 'Production' }),
    ).resolves.toMatchObject({ id: 'env', canManage: true })
  })

  it('rejects a project belonging to a different account', async () => {
    db.project.findFirst.mockResolvedValue(null)
    await expect(
      createEnvironment(manager, {
        accountId: 'account',
        projectId: 'other-project',
        name: 'Production',
      }),
    ).rejects.toThrow('Project does not belong to this account')
    expect(db.vaultEnvironment.create).not.toHaveBeenCalled()
  })
})
