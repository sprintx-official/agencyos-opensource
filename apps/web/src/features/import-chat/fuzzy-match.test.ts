import { describe, expect, it } from 'vitest'
import { findBestTeamMember, normalizeName } from './fuzzy-match'
import type { TeamMemberOption } from './types'

const member = (id: string, firstName: string, lastName: string): TeamMemberOption => ({
  id,
  firstName,
  lastName,
  role: 'BD',
  status: 'ACTIVE',
})

describe('normalizeName', () => {
  it('lowercases, strips punctuation and collapses whitespace', () => {
    expect(normalizeName('  Jordan   Quill. ')).toBe('jordan quill')
  })
})

describe('findBestTeamMember', () => {
  const members = [
    member('1', 'Apple', 'Reviewer'),
    member('2', 'Jordan', 'Quill'),
    member('3', 'Riley', 'Marsh'),
  ]

  it('returns the closest match above the threshold', () => {
    expect(findBestTeamMember('jordan quill', members)?.id).toBe('2')
  })

  it('returns null when nothing matches closely', () => {
    expect(findBestTeamMember('Unknown Person', members)).toBeNull()
  })

  it('handles case, spacing and punctuation differences', () => {
    expect(findBestTeamMember('jordan   QUILL.', members)?.id).toBe('2')
  })

  it('tolerates small typos', () => {
    expect(findBestTeamMember('Jordn Quill', members)?.id).toBe('2')
  })

  it('does not match a first name against a full name', () => {
    expect(findBestTeamMember('Jordan', members)).toBeNull()
  })

  it('returns null for an empty member list', () => {
    expect(findBestTeamMember('Jordan Quill', [])).toBeNull()
  })
})
