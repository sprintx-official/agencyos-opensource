import { describe, expect, it } from 'vitest'
import {
  canCreateMeetingSchedule,
  canCreateManualMeeting,
  canManageGlobalScheduleException,
  canManageMeeting,
  canManageMeetingSchedule,
} from './meeting-permissions'

describe('canManageMeeting', () => {
  it('allows owners to manage any meeting', () => {
    expect(
      canManageMeeting({
        userId: 'owner-1',
        role: 'OWNER',
        createdById: 'bd-1',
      }),
    ).toBe(true)
  })

  it('allows BD users to manage meetings they created', () => {
    expect(
      canManageMeeting({
        userId: 'bd-1',
        role: 'BD',
        createdById: 'bd-1',
      }),
    ).toBe(true)
  })

  it('blocks BD users from managing meetings created by someone else', () => {
    expect(
      canManageMeeting({
        userId: 'bd-2',
        role: 'BD',
        createdById: 'bd-1',
      }),
    ).toBe(false)
  })

  it('allows BD interns to manage meetings they created', () => {
    expect(
      canManageMeeting({
        userId: 'intern-1',
        role: 'BD_INTERN',
        createdById: 'intern-1',
      }),
    ).toBe(true)
  })

  it('blocks BD interns from managing meetings created by someone else', () => {
    expect(
      canManageMeeting({
        userId: 'intern-2',
        role: 'BD_INTERN',
        createdById: 'bd-1',
      }),
    ).toBe(false)
  })

  it('blocks builders and missing users from management controls', () => {
    expect(
      canManageMeeting({
        userId: 'builder-1',
        role: 'BUILDER',
        createdById: 'builder-1',
      }),
    ).toBe(false)
    expect(canManageMeeting({ userId: undefined, role: undefined, createdById: 'bd-1' })).toBe(
      false,
    )
  })
})

describe('meeting schedule permissions', () => {
  it('allows owners and HR users to create schedules', () => {
    expect(canCreateMeetingSchedule({ role: 'OWNER' })).toBe(true)
    expect(canCreateMeetingSchedule({ role: 'HR' })).toBe(true)
    expect(canCreateMeetingSchedule({ role: 'BD' })).toBe(false)
    expect(canCreateMeetingSchedule({ role: 'BD_INTERN' })).toBe(false)
    expect(canCreateMeetingSchedule({ role: 'BUILDER' })).toBe(false)
    expect(canManageMeetingSchedule({ userId: 'owner-1', role: 'OWNER' })).toBe(true)
    expect(canManageMeetingSchedule({ userId: 'hr-1', role: 'HR' })).toBe(true)
  })

  it('allows HR users to manage schedules they created', () => {
    expect(
      canManageMeetingSchedule({
        userId: 'hr-1',
        role: 'HR',
        createdById: 'hr-1',
      }),
    ).toBe(true)
  })

  it('blocks HR users from managing schedules created by someone else', () => {
    expect(
      canManageMeetingSchedule({
        userId: 'hr-2',
        role: 'HR',
        createdById: 'hr-1',
      }),
    ).toBe(false)
  })

  it('keeps manual meeting creation limited to owner and BD users', () => {
    expect(canCreateManualMeeting({ role: 'OWNER' })).toBe(true)
    expect(canCreateManualMeeting({ role: 'BD' })).toBe(true)
    expect(canCreateManualMeeting({ role: 'BD_INTERN' })).toBe(true)
    expect(canCreateManualMeeting({ role: 'HR' })).toBe(false)
    expect(canCreateManualMeeting({ role: 'BUILDER' })).toBe(false)
  })

  it('keeps global no-meeting days owner-only', () => {
    expect(canManageGlobalScheduleException({ role: 'OWNER' })).toBe(true)
    expect(canManageGlobalScheduleException({ role: 'HR' })).toBe(false)
  })
})
