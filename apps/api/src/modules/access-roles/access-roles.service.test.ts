import { beforeEach, describe, expect, it, vi } from 'vitest'
import { accessRoleSchema, deleteAccessRoleSchema } from '@agencyos/validation'
import * as service from './access-roles.service'

const db = vi.hoisted(() => {
  const client = {
    accessRole: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    accessRoleEvent: { create: vi.fn() },
    user: { findUnique: vi.fn(), update: vi.fn(), updateMany: vi.fn(), count: vi.fn() },
    userInvite: { updateMany: vi.fn() },
    $executeRaw: vi.fn(),
    $transaction: vi.fn(),
  }
  return client
})
const applyAccessChange = vi.hoisted(() => vi.fn())

vi.mock('../../shared/lib/prisma', () => ({ prisma: db }))
vi.mock('../../shared/access/apply-access-change', () => ({ applyAccessChange }))

const role = (members: string[] = [], invites = 0) => ({
  id: 'role-1',
  name: 'Designer',
  modules: { tasks: 'MANAGE' },
  users: members.map((id) => ({ id })),
  _count: { invites },
  createdAt: new Date(),
  updatedAt: new Date(),
})

beforeEach(() => {
  vi.resetAllMocks()
  db.$transaction.mockImplementation((run: (tx: typeof db) => unknown) => run(db))
  db.accessRole.findFirst.mockResolvedValue(null)
})

describe('role names and modules', () => {
  it('refuses a built-in name in any casing', async () => {
    for (const name of ['owner', ' HR ', 'bd manager']) {
      await expect(
        service.createAccessRole('me', { name, modules: { tasks: 'VIEW' } }),
      ).rejects.toMatchObject({ code: 'NAME_TAKEN' })
    }
  })

  it('needs a known module', () => {
    expect(accessRoleSchema.safeParse({ name: 'Ab', modules: {} }).success).toBe(false)
    expect(
      accessRoleSchema.safeParse({ name: 'Ab', modules: { roleManagement: 'MANAGE' } }).success,
    ).toBe(false)
  })

  it('records a rename and applies it to members at once', async () => {
    db.accessRole.findUnique.mockResolvedValue(role(['u1']))
    db.accessRole.update.mockResolvedValue({ ...role(['u1']), name: 'Maker' })
    await service.updateAccessRole('me', 'role-1', { name: 'Maker', modules: { docs: 'VIEW' } })
    expect(db.accessRoleEvent.create.mock.calls[0][0].data).toMatchObject({
      actorId: 'me',
      action: 'UPDATED',
      summary: expect.stringContaining('renamed from "Designer"'),
    })
    expect(applyAccessChange).toHaveBeenCalledWith(['u1'])
  })
})

describe('deleting a role', () => {
  it('is blocked while people or invites still have it', async () => {
    db.accessRole.findUnique.mockResolvedValue(role([], 1))
    await expect(service.deleteAccessRole('me', 'role-1', {})).rejects.toMatchObject({
      code: 'ROLE_IN_USE',
    })
    expect(db.accessRole.delete).not.toHaveBeenCalled()
  })

  it('moves members to the chosen role first', async () => {
    db.accessRole.findUnique.mockResolvedValue(role(['u1']))
    await service.deleteAccessRole('me', 'role-1', { moveTo: 'HR' })
    expect(db.user.updateMany).toHaveBeenCalledWith({
      where: { accessRoleId: 'role-1' },
      data: { role: 'HR', accessRoleId: null },
    })
    expect(db.accessRole.delete).toHaveBeenCalled()
    expect(applyAccessChange).toHaveBeenCalledWith(['u1'])
  })

  it('never moves anyone to owner', () => {
    expect(deleteAccessRoleSchema.safeParse({ moveTo: 'OWNER' }).success).toBe(false)
  })
})

describe('assigning a role', () => {
  beforeEach(() => db.accessRole.findUnique.mockResolvedValue(role()))

  it('refuses your own account', async () => {
    await expect(service.assignAccessRole('me', 'me', 'role-1')).rejects.toThrow('your own')
  })

  it('keeps clients in the portal', async () => {
    db.user.findUnique.mockResolvedValue({ id: 'c', role: 'CLIENT' })
    await expect(service.assignAccessRole('me', 'c', 'role-1')).rejects.toThrow('portal')
    expect(db.user.update).not.toHaveBeenCalled()
  })

  it('does not demote the last owner', async () => {
    db.user.findUnique.mockResolvedValue({ id: 'o', role: 'OWNER' })
    db.user.count.mockResolvedValue(0)
    await expect(service.assignAccessRole('me', 'o', 'role-1')).rejects.toMatchObject({
      code: 'LAST_OWNER',
    })
    expect(db.user.update).not.toHaveBeenCalled()
  })
})
