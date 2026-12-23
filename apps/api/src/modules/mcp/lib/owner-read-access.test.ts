import { expect, it } from 'vitest'
import { hasFullOwnerReadAccess } from './owner-read-access'
import { canSeeFinance } from './finance-visibility'

it('grants full reads only to standard owner read contexts', () => {
  expect(hasFullOwnerReadAccess({ role: 'OWNER', scopes: ['bd:read'] })).toBe(true)
  expect(hasFullOwnerReadAccess({ role: 'OWNER', scopes: ['bd:read', 'bd:redact-finance'] })).toBe(
    false,
  )
  expect(hasFullOwnerReadAccess({ role: 'OWNER', scopes: [] })).toBe(false)
  expect(hasFullOwnerReadAccess({ role: 'OWNER' })).toBe(false)
  for (const role of ['BD', 'BD_INTERN', 'BUILDER', 'HR', 'CLIENT'])
    expect(hasFullOwnerReadAccess({ role, scopes: ['bd:read', 'finance:read'] })).toBe(false)
})

it('keeps explicit finance restrictions on owner-issued shared tokens', () => {
  const owner = { patId: 'pat', userId: 'owner', role: 'OWNER', scopes: ['bd:read'] }
  expect(canSeeFinance(owner)).toBe(true)
  expect(
    canSeeFinance({ ...owner, scopes: ['bd:read', 'finance:read', 'bd:redact-finance'] }),
  ).toBe(false)
})
