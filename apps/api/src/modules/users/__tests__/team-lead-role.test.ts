import { describe, expect, it } from 'vitest'
import { inviteUserSchema, updateUserRoleSchema } from '@agencyos/validation'

describe('TEAM_LEAD is assignable', () => {
  it('can be invited', () => {
    expect(
      inviteUserSchema.safeParse({ email: 'lead@example.com', role: 'TEAM_LEAD' }).success,
    ).toBe(true)
  })

  it('can be set on an existing member', () => {
    expect(updateUserRoleSchema.safeParse({ role: 'TEAM_LEAD' }).success).toBe(true)
  })
})
