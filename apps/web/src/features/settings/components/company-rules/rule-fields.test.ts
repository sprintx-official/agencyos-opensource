import { describe, expect, it } from 'vitest'
import { DEFAULT_POLICY } from '@agencyos/validation'
import { visibleSections } from '../../sections'
import { reviewDraft } from './rule-fields'

describe('company rules form', () => {
  it('sends only values that differ from the current rules', () => {
    const draft = { defaultGraceMinutes: '20', workingDays: [5, 4, 3, 2, 1] }
    expect(reviewDraft(draft, DEFAULT_POLICY)).toEqual({ changes: {}, errors: {} })
    expect(reviewDraft({ defaultGraceMinutes: '10' }, DEFAULT_POLICY).changes).toEqual({
      defaultGraceMinutes: 10,
    })
  })

  it('reports an empty or out-of-range number against its own field', () => {
    expect(reviewDraft({ defaultGraceMinutes: '' }, DEFAULT_POLICY).errors).toHaveProperty(
      'defaultGraceMinutes',
    )
    expect(reviewDraft({ sickLeaveQuotaDays: '-1' }, DEFAULT_POLICY).errors).toHaveProperty(
      'sickLeaveQuotaDays',
    )
  })

  it.each(['OWNER', 'HR'])('is offered to %s', (role) => {
    expect(visibleSections(role, false).map((section) => section.id)).toContain('rules')
  })

  it.each(['BUILDER', 'TEAM_LEAD', 'BD', 'CLIENT'])('is hidden from %s', (role) => {
    expect(visibleSections(role, false).map((section) => section.id)).not.toContain('rules')
  })
})
