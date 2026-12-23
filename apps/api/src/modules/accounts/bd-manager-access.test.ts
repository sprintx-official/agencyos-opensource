import { describe, expect, it } from 'vitest'
import { BD_ROLES, SALES_ROLES, isBdEquivalent } from '@agencyos/types'
import { bdWhereClause, accountOptionsWhereClause } from './accounts-list.service'
import { conversationVisibilityWhere } from '../../shared/lib/conversation-visibility'
import { roleWhereClause } from '../meetings/meetings.service'
import { blockerAccessFilter } from '../blockers/blockers.access'
import { taskAccessFilter } from '../tasks/tasks.helpers'
import { accountScope, projectScope } from '../microsoft-teams/teams-policy'

describe('BD Manager account access', () => {
  it('has BD actions and financial visibility', () => {
    expect(BD_ROLES).toContain('BD_MANAGER')
    expect(SALES_ROLES).toContain('BD_MANAGER')
    expect(isBdEquivalent('BD_MANAGER')).toBe(true)
  })

  it('can list and open every account without assignment', () => {
    expect(bdWhereClause('manager', 'BD_MANAGER')).toEqual({})
    expect(accountOptionsWhereClause('manager', 'BD_MANAGER')).toEqual({})
  })

  it.each(['BD', 'BD_INTERN'])('keeps %s scoped to created or assigned accounts', (role) => {
    expect(bdWhereClause('bd', role)).toEqual({
      OR: [{ createdById: 'bd' }, { assignments: { some: { userId: 'bd' } } }],
    })
  })

  it('can view account conversations while private chats still require membership', () => {
    expect(conversationVisibilityWhere('manager', 'BD_MANAGER')).toEqual({
      OR: [
        { type: { in: ['IMPORTED', 'PROJECT_CHAT'] }, accountId: { not: null } },
        { type: 'CHANNEL', members: { some: { userId: 'manager' } } },
        { type: 'DIRECT', members: { some: { userId: 'manager' } } },
      ],
    })
  })

  it('can view account meetings without attending them', () => {
    expect(roleWhereClause('manager', 'BD_MANAGER')).toEqual({
      OR: [
        { accountId: { not: null } },
        { projectId: { not: null } },
        { createdById: 'manager' },
        { attendees: { some: { userId: 'manager' } } },
      ],
    })
  })

  it('can work on account tasks and blockers without assignment', () => {
    expect(taskAccessFilter('manager', 'BD_MANAGER').OR).toContainEqual({
      accountId: { not: null },
    })
    expect(blockerAccessFilter('manager', 'BD_MANAGER').OR).toContainEqual({ account: {} })
  })

  it('can view Teams chats for every account and its projects', () => {
    const manager = { userId: 'manager', role: 'BD_MANAGER' }
    expect(accountScope(manager)).toEqual({})
    expect(projectScope(manager)).toEqual({})
  })
})
