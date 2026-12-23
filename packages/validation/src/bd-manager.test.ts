import { describe, expect, it } from 'vitest'
import { inviteUserSchema, updateUserRoleSchema, listUsersQuerySchema } from './user'

describe('BD Manager role', () => {
  it('can be invited as a team member', () => {
    expect(
      inviteUserSchema.safeParse({ email: 'manager@example.com', role: 'BD_MANAGER' }).success,
    ).toBe(true)
  })
  it('can be assigned to an existing member', () => {
    expect(updateUserRoleSchema.safeParse({ role: 'BD_MANAGER' }).success).toBe(true)
  })
  it('can be included in user filters', () => {
    expect(listUsersQuerySchema.safeParse({ role: ['BD', 'BD_MANAGER'] }).success).toBe(true)
  })
})
