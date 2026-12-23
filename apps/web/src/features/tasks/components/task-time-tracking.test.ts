import { describe, expect, it } from 'vitest'
import type { AuthUser } from '@agencyos/types'
import type { TaskInfo } from '../types'
import { canManageTaskTimeEntryUser, canTrackTaskTimeFor } from './task-permissions'
import { parseDurationInput } from './task-time-entry-utils'

const task = (overrides: Partial<TaskInfo>): TaskInfo =>
  ({
    id: 'task-1',
    title: 'Task',
    description: null,
    status: 'TODO',
    priority: 'MEDIUM',
    dueDate: null,
    startDate: null,
    timeEstimate: null,
    releaseNotes: null,
    demoRecordingUrl: null,
    stepsToReproduce: null,
    reproduceEvidenceUrl: null,
    rootCause: null,
    howItIsFixed: null,
    fixedEvidenceUrl: null,
    isRecurring: false,
    recurringInterval: null,
    assignedToId: 'builder-1',
    assignedById: 'owner-1',
    projectId: 'project-1',
    deliverableId: 'deliverable-1',
    accountId: null,
    completedAt: null,
    createdAt: '2026-07-08T00:00:00.000Z',
    updatedAt: '2026-07-08T00:00:00.000Z',
    ...overrides,
  }) as TaskInfo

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

describe('canTrackTaskTimeFor', () => {
  it('blocks builders when a project is missing', () => {
    expect(canTrackTaskTimeFor(task({ projectId: null }), user({ role: 'BUILDER' }))).toBe(false)
  })

  it('blocks builders when a deliverable is missing', () => {
    expect(canTrackTaskTimeFor(task({ deliverableId: null }), user({ role: 'BUILDER' }))).toBe(
      false,
    )
  })

  it('allows builders when both project and deliverable are present', () => {
    expect(canTrackTaskTimeFor(task({}), user({ role: 'BUILDER' }))).toBe(true)
  })

  it('does not restrict non-builders with missing links', () => {
    expect(
      canTrackTaskTimeFor(task({ projectId: null, deliverableId: null }), user({ role: 'OWNER' })),
    ).toBe(true)
  })
})

describe('task time entry management permissions', () => {
  it('allows team leads to manage entries for led members only', () => {
    const ledMemberIds = new Set(['member-1'])
    const lead = user({ role: 'BUILDER' })

    expect(canManageTaskTimeEntryUser(lead, 'member-1', ledMemberIds)).toBe(true)
    expect(canManageTaskTimeEntryUser(lead, 'user-1', ledMemberIds)).toBe(true)
    expect(canManageTaskTimeEntryUser(lead, 'member-2', ledMemberIds)).toBe(false)
  })

  it('blocks non-lead builders from managing entries', () => {
    const builder = user({ role: 'BUILDER' })

    expect(canManageTaskTimeEntryUser(builder, 'member-1', new Set())).toBe(false)
  })
})

describe('parseDurationInput', () => {
  it('parses ClickUp-style hour and minute duration input', () => {
    expect(parseDurationInput('3h 20m')).toBe(3.33)
    expect(parseDurationInput('3h20m')).toBe(3.33)
    expect(parseDurationInput('23h')).toBe(23)
    expect(parseDurationInput('45m')).toBe(0.75)
    expect(parseDurationInput('1.5')).toBe(1.5)
  })

  it('rejects empty, zero, and invalid duration input', () => {
    expect(parseDurationInput('')).toBeNull()
    expect(parseDurationInput('0')).toBeNull()
    expect(parseDurationInput('later')).toBeNull()
    expect(parseDurationInput('3meters')).toBeNull()
  })
})
