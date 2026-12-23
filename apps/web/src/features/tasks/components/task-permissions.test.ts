import { describe, expect, it } from 'vitest'
import type { AuthUser } from '@agencyos/types'
import type { TaskInfo } from '../types'
import { canDeleteTaskFor, isTaskRowEditableFor } from './task-permissions'

const task = {
  id: 'task-1',
  assignedById: 'creator-1',
  assignedToId: 'builder-1',
} as TaskInfo

const user = (overrides: Partial<AuthUser>): AuthUser =>
  ({
    id: 'user-1',
    email: 'user@example.com',
    firstName: 'User',
    lastName: 'One',
    role: 'BUILDER',
    status: 'ACTIVE',
    ...overrides,
  }) as AuthUser

describe('canDeleteTaskFor', () => {
  it('blocks missing users even when led members include the assignee', () => {
    expect(canDeleteTaskFor(task, null, false, new Set(['builder-1']))).toBe(false)
  })

  it('allows builders to delete tasks assigned to members they lead', () => {
    expect(canDeleteTaskFor(task, user({ id: 'lead-1' }), false, new Set(['builder-1']))).toBe(true)
  })

  it('blocks delete actions in read-only mode', () => {
    expect(canDeleteTaskFor(task, user({ role: 'OWNER' }), true, new Set())).toBe(false)
  })
})

describe('isTaskRowEditableFor', () => {
  it.each(['BUILDER', 'TEAM_LEAD', 'HR'] as const)(
    'allows an accessible task to be edited by a non-assignee %s',
    (role) => {
      expect(isTaskRowEditableFor(task, user({ id: 'member-1', role }), false)).toBe(true)
    },
  )

  it('keeps client task access read-only', () => {
    expect(
      isTaskRowEditableFor(
        task,
        user({ id: 'client-1', role: 'CLIENT', accountId: 'account-1' }),
        false,
      ),
    ).toBe(false)
  })
})
