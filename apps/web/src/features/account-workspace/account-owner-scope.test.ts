import { describe, expect, it } from 'vitest'
import { ownerScopeCondition, ownerScopeFromParam, withOwnerScope } from './account-owner-scope'

describe('ownerScopeFromParam', () => {
  it('reads the me scope', () => {
    expect(ownerScopeFromParam('me')).toBe('me')
  })

  it('treats an absent param as all', () => {
    expect(ownerScopeFromParam(null)).toBe('all')
  })

  it('falls back to all for a value it does not recognise', () => {
    expect(ownerScopeFromParam('')).toBe('all')
    expect(ownerScopeFromParam('all')).toBe('all')
    expect(ownerScopeFromParam('ME')).toBe('all')
    expect(ownerScopeFromParam('true')).toBe('all')
  })
})

describe('ownerScopeCondition', () => {
  it('sends no condition for all', () => {
    expect(ownerScopeCondition('all')).toBeNull()
  })

  it('asks the server for the current user as primary owner', () => {
    expect(ownerScopeCondition('me')).toEqual({
      id: 'owner-me',
      field: 'owner',
      op: 'is_any_of',
      value: ['me'],
    })
  })
})

describe('withOwnerScope', () => {
  it('adds the param when scoping to me', () => {
    expect(withOwnerScope(new URLSearchParams(), 'me').toString()).toBe('owner=me')
  })

  it('removes the param when going back to all', () => {
    expect(withOwnerScope(new URLSearchParams('owner=me'), 'all').toString()).toBe('')
  })

  it('leaves unrelated params alone', () => {
    expect(withOwnerScope(new URLSearchParams('tab=conv:c1&owner=me'), 'all').toString()).toBe(
      'tab=conv%3Ac1',
    )
  })

  it('does not mutate the params it was given', () => {
    const params = new URLSearchParams('owner=me')
    withOwnerScope(params, 'all')
    expect(params.get('owner')).toBe('me')
  })
})
