import { describe, expect, it, vi } from 'vitest'

const prismaMock = vi.hoisted(() => ({
  user: { findUnique: vi.fn() },
  passwordResetToken: { updateMany: vi.fn(), create: vi.fn() },
}))

vi.mock('../../shared/lib/prisma', () => ({ prisma: prismaMock }))
vi.mock('../../shared/lib/email', () => ({ sendPasswordResetEmail: vi.fn() }))

import { requestPasswordReset } from './auth.service'

describe('requestPasswordReset', () => {
  it('never issues a reset token for an account without a password', async () => {
    prismaMock.user.findUnique.mockResolvedValue({ id: 'system-user', passwordHash: '' })
    await requestPasswordReset('ghazi@system.agencyos')
    expect(prismaMock.passwordResetToken.create).not.toHaveBeenCalled()
  })
})
