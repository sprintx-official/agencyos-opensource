import { describe, expect, it } from 'vitest'
import type { TeamMemberOption } from './types'
import { importUserLabel, sortImportUsers } from './import-user-options'

function user(
  id: string,
  role: TeamMemberOption['role'],
  status: 'ACTIVE' | 'INACTIVE' = 'ACTIVE',
  firstName = id,
): TeamMemberOption {
  return { id, firstName, lastName: 'Person', role, status }
}

describe('import user options', () => {
  it('includes every role and puts all inactive users below active users', () => {
    const users = [
      user('former-bd', 'BD', 'INACTIVE'),
      user('hr', 'HR'),
      user('builder', 'BUILDER'),
      user('client', 'CLIENT'),
      user('intern', 'BD_INTERN'),
      user('owner', 'OWNER'),
      user('lead', 'TEAM_LEAD'),
      user('bd', 'BD'),
      user('former-owner', 'OWNER', 'INACTIVE'),
    ]
    expect(sortImportUsers(users).map(({ id }) => id)).toEqual([
      'bd',
      'owner',
      'intern',
      'client',
      'builder',
      'lead',
      'hr',
      'former-bd',
      'former-owner',
    ])
    expect(users[0].id).toBe('former-bd')
  })

  it('sorts names alphabetically within a role', () => {
    expect(
      sortImportUsers([user('z', 'BD', 'ACTIVE', 'Zara'), user('a', 'BD', 'ACTIVE', 'adler')]).map(
        ({ id }) => id,
      ),
    ).toEqual(['a', 'z'])
  })

  it('shows role and inactive status in both selectable and selected labels', () => {
    expect(importUserLabel(user('Ayesha', 'CLIENT', 'INACTIVE'))).toBe(
      'Ayesha Person · Client · Inactive',
    )
    expect(importUserLabel(user('Ali', 'BD_INTERN'))).toBe('Ali Person · BD Intern')
  })
})
