import { describe, expect, it } from 'vitest'
import { listUsersQuerySchema } from './user'
describe('listUsersQuerySchema', () => {
  it('accepts a role list including TEAM_LEAD', () => {
    const result = listUsersQuerySchema.safeParse({
      role: ['OWNER', 'BD', 'BD_INTERN', 'BUILDER', 'TEAM_LEAD', 'HR'],
    })
    expect(result.success).toBe(true)
  })
  it('rejects unknown roles', () => {
    expect(listUsersQuerySchema.safeParse({ role: 'ADMIN' }).success).toBe(false)
  })
})
