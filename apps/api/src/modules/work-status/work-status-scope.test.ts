import { describe, expect, it } from 'vitest'
import { scopeWorkStatusMemberIds } from './work-status-scope'

describe('scopeWorkStatusMemberIds', () => {
  it('keeps the whole team when no member is selected', () => {
    expect(scopeWorkStatusMemberIds(['member-1', 'member-2'])).toEqual(['member-1', 'member-2'])
  })

  it('returns only the selected team member', () => {
    expect(scopeWorkStatusMemberIds(['member-1', 'member-2'], 'member-2')).toEqual(['member-2'])
  })

  it('returns no members when the selection is outside the team', () => {
    expect(scopeWorkStatusMemberIds(['member-1', 'member-2'], 'outsider')).toEqual([])
  })
})
