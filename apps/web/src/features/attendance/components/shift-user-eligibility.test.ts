import { describe, expect, it } from 'vitest'
import type { UserSummary } from '@agencyos/types'
import { isEmployeeAssignedToShift, isShiftManageEligible } from './shift-user-eligibility'

const selectedShift = {
  id: 'selected-shift',
  name: 'Selected',
  startTime: '09:00',
  endTime: '17:00',
}

function user(overrides: Partial<UserSummary> = {}): UserSummary {
  return {
    id: 'user-1',
    firstName: 'Test',
    lastName: 'User',
    avatarUrl: null,
    role: 'BUILDER',
    status: 'ACTIVE',
    shift: null,
    ...overrides,
  }
}

describe('shift user eligibility', () => {
  it('includes active employees who are unassigned or on the selected shift', () => {
    expect(isShiftManageEligible(user(), selectedShift.id)).toBe(true)
    expect(isShiftManageEligible(user({ shift: selectedShift }), selectedShift.id)).toBe(true)
  })

  it('excludes inactive employees and employees assigned elsewhere', () => {
    expect(isShiftManageEligible(user({ status: 'INACTIVE' }), selectedShift.id)).toBe(false)
    expect(
      isShiftManageEligible(
        user({ shift: { ...selectedShift, id: 'other-shift' } }),
        selectedShift.id,
      ),
    ).toBe(false)
  })

  it('excludes clients from the list and assigned count', () => {
    const client = user({ role: 'CLIENT', shift: selectedShift })
    expect(isShiftManageEligible(client, selectedShift.id)).toBe(false)
    expect(isEmployeeAssignedToShift(client, selectedShift.id)).toBe(false)
  })

  it('counts an employee assigned to the selected shift', () => {
    expect(isEmployeeAssignedToShift(user({ shift: selectedShift }), selectedShift.id)).toBe(true)
  })
})
