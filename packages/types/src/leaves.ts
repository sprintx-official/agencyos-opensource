import type { AttendanceLeaveReason } from './attendance'

export type LeaveKind = 'FULL_DAY' | 'HALF_DAY' | 'SHORT'
export type LeaveHalf = 'FIRST' | 'SECOND'
export type LeaveStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED'
export type LeaveStage = 'AWAITING_MANAGER' | 'AWAITING_HR'

export const LEAVE_TYPES: AttendanceLeaveReason[] = ['SICK', 'CASUAL', 'ANNUAL', 'OTHER']

export const LEAVE_TYPE_LABELS: Record<AttendanceLeaveReason, string> = {
  SICK: 'Sick',
  CASUAL: 'Casual',
  ANNUAL: 'Annual',
  OTHER: 'Other',
}

export const LEAVE_KIND_DAYS: Record<LeaveKind, number> = {
  FULL_DAY: 1,
  HALF_DAY: 0.5,
  SHORT: 0.25,
}

export interface AdminApprovedLeaveInput {
  userId: string
  type: AttendanceLeaveReason
  kind: LeaveKind
  half?: LeaveHalf
  startDate: string
  endDate: string
  shortStart?: string
  shortEnd?: string
  reason: string
}

export interface LeaveRequestDTO {
  id: string
  userId: string
  userName: string
  type: AttendanceLeaveReason | null
  kind: LeaveKind
  half: LeaveHalf | null
  startDate: string
  endDate: string
  shortStart: string | null
  shortEnd: string | null
  totalDays: number
  isUnpaid: boolean
  reason: string
  status: LeaveStatus
  approverId: string | null
  approverName: string | null
  decidedAt: string | null
  decisionNote: string | null
  managerUserId: string | null
  managerApprovedById: string | null
  managerApprovedByName: string | null
  managerApprovedAt: string | null
  managerDecisionNote: string | null
  stage: LeaveStage | null
  createdAt: string
}

export interface LeaveAllocationDTO {
  id: string
  userId: string
  year: number
  type: AttendanceLeaveReason
  totalDays: number
  used: number
  remaining: number
  note: string | null
}

export interface LeavePeriodDTO {
  periodStart: string
  nextPeriodStart: string
}

export interface AnniversaryLeaveAllocationsDTO extends LeavePeriodDTO {
  active: boolean
  allocations: LeaveAllocationDTO[]
}

export interface LeaveBalanceDTO {
  year: number
  period?: LeavePeriodDTO
  buckets: {
    type: AttendanceLeaveReason
    allocated: number
    used: number
    remaining: number
  }[]
  shortLeavesUsedThisMonth: number
  shortLeaveMonthlyLimit: number
}

export type LeaveChangeDTO = {
  field: string
  before: string | number | boolean | null
  after: string | number | boolean | null
}

export interface LeaveHistoryDTO {
  action: string
  id: string
  actorId: string | null
  actorName: string | null
  createdAt: string
  description: string
  changes: LeaveChangeDTO[] | null
}

export interface LeaveDetailsDTO {
  actorNames: Record<string, string>
  request: LeaveRequestDTO
  history: LeaveHistoryDTO[]
}

export interface LeaveDeductionDTO {
  id: string
  userId: string
  userName: string
  type: AttendanceLeaveReason
  days: number
  date: string
  reason: string
  createdByName: string
  createdAt: string
}

export interface CreateLeaveDeductionInput {
  userId: string
  type: AttendanceLeaveReason
  days: number
  date: string
  reason: string
}
