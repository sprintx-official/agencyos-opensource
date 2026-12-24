import { describe, expect, it, vi } from 'vitest'
import { updateEmployeeWithClient } from './employees.service'

vi.mock('../mcp-oauth/oauth.tokens', () => ({ revokeOAuthTokensForUser: vi.fn() }))
vi.mock('../tasks/task-collaboration-server', () => ({ closeCollaborationFor: vi.fn() }))
vi.mock('../../shared/socket', () => ({
  getIO: () => ({ in: () => ({ disconnectSockets: vi.fn() }) }),
}))

function client(role: string) {
  const tx = {
    user: {
      findUnique: vi.fn().mockResolvedValue({ email: 'current@example.com', role }),
      update: vi.fn(),
    },
    employeeHrProfile: {
      findUnique: vi.fn().mockResolvedValue({ id: 'hr-1', userId: 'target' }),
      update: vi.fn().mockResolvedValue({ id: 'hr-1', employeeCode: 'EMP001' }),
    },
    passwordResetToken: { updateMany: vi.fn() },
    userInvite: { updateMany: vi.fn() },
    revokedRefreshToken: { upsert: vi.fn() },
    pushSubscription: { deleteMany: vi.fn() },
    activityLog: { create: vi.fn() },
  }
  return {
    tx,
    prisma: { $transaction: vi.fn(async (action: (value: typeof tx) => unknown) => action(tx)) },
  }
}

const hr = { userId: 'hr-user', role: 'HR' }
const owner = { userId: 'other-owner', role: 'OWNER' }

describe('sign-in details on an employee record', () => {
  it("only lets an owner change an owner's sign-in email", async () => {
    const value = client('OWNER')
    await expect(
      updateEmployeeWithClient(value.prisma as never, 'target', { email: 'new@example.com' }, hr),
    ).rejects.toMatchObject({ status: 403 })
    expect(value.tx.user.update).not.toHaveBeenCalled()
  })

  it("lets HR edit an owner's other details when the email is unchanged", async () => {
    const value = client('OWNER')
    await updateEmployeeWithClient(
      value.prisma as never,
      'target',
      { email: 'current@example.com', phone: '123', department: 'Ops' },
      hr,
    )
    expect(value.tx.user.update).toHaveBeenCalledOnce()
    expect(value.tx.passwordResetToken.updateMany).not.toHaveBeenCalled()
  })

  it.each([
    ['HR', 'BUILDER', hr],
    ['another owner', 'OWNER', owner],
  ])('cancels outstanding links when %s changes a %s email', async (_name, role, actor) => {
    const value = client(role)
    await updateEmployeeWithClient(
      value.prisma as never,
      'target',
      { email: 'new@example.com' },
      actor,
    )
    expect(value.tx.user.update).toHaveBeenCalledOnce()
    expect(value.tx.passwordResetToken.updateMany).toHaveBeenCalledOnce()
    expect(value.tx.userInvite.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: { status: 'REVOKED' } }),
    )
    expect(value.tx.revokedRefreshToken.upsert).toHaveBeenCalledOnce()
  })
})
