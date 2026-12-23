import type { AttendanceLeaveReason } from '@agencyos/types'
import type { PolicyKey } from '@agencyos/validation'
import { currentPolicy, policyOn } from '../../shared/lib/policy'
import { LeaveError } from './leave-error'

const QUOTA_KEYS = {
  SICK: 'sickLeaveQuotaDays',
  CASUAL: 'casualLeaveQuotaDays',
  ANNUAL: 'annualLeaveQuotaDays',
  OTHER: 'otherLeaveQuotaDays',
} as const satisfies Record<AttendanceLeaveReason, PolicyKey>

/**
 * Days a person gets for a leave year when HR has not set their own allocation. A finished year
 * keeps the quota that applied on its last day, so later edits do not change past balances.
 */
export function defaultQuota(type: AttendanceLeaveReason, start: Date, end: Date): number {
  const lastDay = new Date(end.getTime() - 86_400_000)
  const now = new Date()
  const rules = now < start ? policyOn(start) : now >= end ? policyOn(lastDay) : currentPolicy()
  return rules[QUOTA_KEYS[type]]
}

export function assertLeaveTypeEnabled(type: AttendanceLeaveReason, date: Date): void {
  if (!policyOn(date).enabledLeaveTypes.includes(type)) {
    throw new LeaveError('TYPE_DISABLED', 'This leave type is not available for these dates')
  }
}

export function anniversaryLeaveEnabled(date: Date): boolean {
  return policyOn(date).leaveYearBasis === 'ANNIVERSARY'
}
