import { isBdEquivalent } from '@agencyos/types'

export function canManageMeeting(input: {
  userId?: string | null
  role?: string | null
  createdById?: string | null
}): boolean {
  if (!input.userId || !input.role) return false
  if (input.role === 'OWNER') return true
  return isBdEquivalent(input.role) && input.createdById === input.userId
}

export function canCreateManualMeeting(input: { role?: string | null }): boolean {
  return input.role === 'OWNER' || isBdEquivalent(input.role)
}

export function canCreateMeetingSchedule(input: { role?: string | null }): boolean {
  return input.role === 'OWNER' || input.role === 'HR'
}

export function canCreateMeeting(input: { role?: string | null }): boolean {
  return canCreateManualMeeting(input) || canCreateMeetingSchedule(input)
}

export function canManageMeetingSchedule(input: {
  userId?: string | null
  role?: string | null
  createdById?: string | null
}): boolean {
  if (!input.userId || !input.role) return false
  if (input.role === 'OWNER') return true
  if (input.role !== 'HR') return false
  return !input.createdById || input.createdById === input.userId
}

export function canManageGlobalScheduleException(input: { role?: string | null }): boolean {
  return input.role === 'OWNER'
}
