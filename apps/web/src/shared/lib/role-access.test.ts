import { describe, expect, it } from 'vitest'
import { canListAccounts, canListDeliverables, isTeamMember } from './role-access'

describe('role access mirrors the API guards', () => {
  it.each([
    ['OWNER', true, true, true],
    ['BD', true, true, true],
    ['BD_MANAGER', true, true, true],
    ['BD_INTERN', true, true, true],
    ['BUILDER', true, false, true],
    ['TEAM_LEAD', true, false, false],
    ['HR', true, false, false],
    ['CLIENT', false, false, false],
  ] as const)('%s', (role, team, accounts, deliverables) => {
    expect([isTeamMember(role), canListAccounts(role), canListDeliverables(role)]).toEqual([
      team,
      accounts,
      deliverables,
    ])
  })
})
