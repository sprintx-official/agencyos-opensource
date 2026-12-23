import type { UserSummary } from '@agencyos/types'

type ShiftUser = Pick<UserSummary, 'role' | 'status' | 'shift'>

export function isShiftManageEligible(user: ShiftUser, shiftId: string): boolean {
  return (
    user.role !== 'CLIENT' &&
    user.status === 'ACTIVE' &&
    (user.shift == null || user.shift.id === shiftId)
  )
}

export function isEmployeeAssignedToShift(user: ShiftUser, shiftId: string): boolean {
  return user.role !== 'CLIENT' && user.shift?.id === shiftId
}
