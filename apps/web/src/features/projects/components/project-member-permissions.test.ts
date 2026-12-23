import { describe, expect, it } from 'vitest'
import {
  canManageProjectMembers,
  canRemoveProjectMember,
  isProjectLeadBuilder,
} from './project-member-permissions'

const members = [
  { userId: 'lead-1', role: 'LEAD_BUILDER' as const },
  { userId: 'builder-1', role: 'SUPPORTING_BUILDER' as const },
  { userId: 'bd-1', role: 'BD' as const },
]

describe('isProjectLeadBuilder', () => {
  it('is true only for a lead builder membership on the project', () => {
    expect(isProjectLeadBuilder(members, 'lead-1')).toBe(true)
    expect(isProjectLeadBuilder(members, 'builder-1')).toBe(false)
    expect(isProjectLeadBuilder(members, 'bd-1')).toBe(false)
    expect(isProjectLeadBuilder(members, 'outsider-1')).toBe(false)
  })

  it('handles missing members and user id', () => {
    expect(isProjectLeadBuilder(undefined, 'lead-1')).toBe(false)
    expect(isProjectLeadBuilder(members, undefined)).toBe(false)
    expect(isProjectLeadBuilder(members, null)).toBe(false)
  })
})

describe('canManageProjectMembers', () => {
  it('always allows owners, BD, and BD interns', () => {
    expect(canManageProjectMembers(undefined, 'OWNER', 'owner-1')).toBe(true)
    expect(canManageProjectMembers(undefined, 'BD', 'bd-1')).toBe(true)
    expect(canManageProjectMembers(undefined, 'BD_INTERN', 'intern-1')).toBe(true)
  })

  it('allows the project lead builder regardless of org role', () => {
    expect(canManageProjectMembers(members, 'TEAM_LEAD', 'lead-1')).toBe(true)
    expect(canManageProjectMembers(members, 'BUILDER', 'lead-1')).toBe(true)
  })

  it('denies builders who are not the lead builder', () => {
    expect(canManageProjectMembers(members, 'BUILDER', 'builder-1')).toBe(false)
    expect(canManageProjectMembers(members, 'TEAM_LEAD', 'reportee-1')).toBe(false)
    expect(canManageProjectMembers(members, 'HR', 'hr-1')).toBe(false)
    expect(canManageProjectMembers(members, 'CLIENT', 'lead-1')).toBe(false)
  })
})

describe('canRemoveProjectMember', () => {
  it('allows removing other members', () => {
    expect(canRemoveProjectMember('user-2', 'user-1')).toBe(true)
  })

  it('blocks removing your own membership', () => {
    expect(canRemoveProjectMember('user-1', 'user-1')).toBe(false)
  })

  it('allows removal when the current user is unknown', () => {
    expect(canRemoveProjectMember('user-1', undefined)).toBe(true)
    expect(canRemoveProjectMember('user-1', null)).toBe(true)
  })
})
