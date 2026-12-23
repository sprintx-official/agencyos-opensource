import { beforeEach, describe, expect, it, vi } from 'vitest'

const prisma = vi.hoisted(() => ({
  project: { findFirst: vi.fn() },
  projectMember: { findUnique: vi.fn() },
}))
const checkProjectAccess = vi.hoisted(() => vi.fn())
vi.mock('../../shared/lib/prisma', () => ({ prisma }))
vi.mock('../../shared/access/project-access', () => ({ checkProjectAccess }))

import {
  canConfigureProjectRepositories,
  canViewProjectRepositories,
} from './project-repositories.access'

beforeEach(() => vi.clearAllMocks())

describe('project repository access', () => {
  it('lets owners configure existing projects', async () => {
    prisma.project.findFirst.mockResolvedValue({ id: 'project-1' })
    await expect(
      canConfigureProjectRepositories({ userId: 'owner', role: 'OWNER' }, 'project-1'),
    ).resolves.toBe(true)
  })

  it('requires a direct builder membership', async () => {
    prisma.projectMember.findUnique
      .mockResolvedValueOnce({ id: 'member-1' })
      .mockResolvedValueOnce(null)
    await expect(
      canConfigureProjectRepositories({ userId: 'builder', role: 'BUILDER' }, 'project-1'),
    ).resolves.toBe(true)
    await expect(
      canConfigureProjectRepositories({ userId: 'other', role: 'BUILDER' }, 'project-1'),
    ).resolves.toBe(false)
  })

  it('never exposes repository metadata to clients', async () => {
    await expect(
      canViewProjectRepositories({ userId: 'client', role: 'CLIENT' }, 'project-1'),
    ).resolves.toBe(false)
    expect(checkProjectAccess).not.toHaveBeenCalled()
  })
})
