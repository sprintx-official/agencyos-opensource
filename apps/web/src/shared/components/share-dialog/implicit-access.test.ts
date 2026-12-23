import { describe, expect, it } from 'vitest'
import { implicitAccessFor } from './implicit-access'

describe('implicitAccessFor', () => {
  it('marks the creator, showing You for the current user', () => {
    expect(
      implicitAccessFor({ id: 'u1', role: 'BUILDER' }, { noun: 'doc', creatorId: 'u1' }),
    ).toEqual({
      badge: 'Creator',
      implicitAccess: 'Created this doc',
      accessLabel: 'Full access',
      implicitRank: 0,
    })
    expect(
      implicitAccessFor(
        { id: 'u1', role: 'OWNER' },
        { noun: 'doc', creatorId: 'u1', currentUserId: 'u1' },
      ).badge,
    ).toBe('You')
  })

  it('marks admin roles and leaves everyone else alone', () => {
    expect(implicitAccessFor({ id: 'u2', role: 'OWNER' }, { noun: 'doc' })).toEqual({
      badge: 'Owner',
      implicitAccess: 'Owner · can access every doc',
      accessLabel: 'Full access',
      implicitRank: 1,
    })
    expect(implicitAccessFor({ id: 'u3', role: 'BD' }, { noun: 'doc' })).toEqual({})
    expect(
      implicitAccessFor({ id: 'u3', role: 'BD' }, { noun: 'file', adminRoles: ['BD'] })
        .implicitAccess,
    ).toBe('Business Development · can access every file')
  })
})
