import { describe, expect, it } from 'vitest'
import { canReviewBenchRequest, resolveBulkTargetIds } from './work-status-permissions'

const team = {
  teamLeadId: 'lead',
  memberIds: ['member-1', 'member-2'],
}

describe('resolveBulkTargetIds', () => {
  it('excludes the acting Team Lead from a whole-team add', () => {
    expect(
      resolveBulkTargetIds({
        actor: { userId: 'lead', role: 'BUILDER' },
        team,
        action: 'ADD',
        scope: 'TEAM',
      }),
    ).toEqual(['member-1', 'member-2'])
  })

  it('allows HR and Owner to include the Team Lead', () => {
    for (const role of ['HR', 'OWNER'] as const) {
      expect(
        resolveBulkTargetIds({
          actor: { userId: role.toLowerCase(), role },
          team,
          action: 'ADD',
          scope: 'TEAM',
        }),
      ).toEqual(['lead', 'member-1', 'member-2'])
    }
  })

  it('rejects an outsider and a Team Lead auto-adding themselves', () => {
    expect(() =>
      resolveBulkTargetIds({
        actor: { userId: 'outsider', role: 'BUILDER' },
        team,
        action: 'ADD',
        scope: 'TEAM',
      }),
    ).toThrow('You cannot manage bench for this team')
    expect(() =>
      resolveBulkTargetIds({
        actor: { userId: 'lead', role: 'BUILDER' },
        team,
        action: 'ADD',
        scope: 'MEMBER',
        userId: 'lead',
      }),
    ).toThrow('Submit your own time as a bench declaration')
  })

  it('keeps a Team Lead self request visible for approval', () => {
    expect(
      resolveBulkTargetIds({
        actor: { userId: 'lead', role: 'BUILDER' },
        team,
        action: 'APPROVE',
        scope: 'MEMBER',
        userId: 'lead',
      }),
    ).toEqual(['lead'])
  })
})

describe('canReviewBenchRequest', () => {
  it('prevents self approval even for privileged roles', () => {
    expect(
      canReviewBenchRequest({
        actor: { userId: 'owner', role: 'OWNER' },
        requesterId: 'owner',
        leadsRequester: true,
      }),
    ).toBe(false)
  })

  it('allows HR, Owner, and the requesters Team Lead', () => {
    expect(
      canReviewBenchRequest({
        actor: { userId: 'hr', role: 'HR' },
        requesterId: 'member',
        leadsRequester: false,
      }),
    ).toBe(true)
    expect(
      canReviewBenchRequest({
        actor: { userId: 'lead', role: 'BUILDER' },
        requesterId: 'member',
        leadsRequester: true,
      }),
    ).toBe(true)
  })
})
