import type { UserSummary } from './user'

export type WorkDayStatusState =
  | 'COMPLETE'
  | 'MISSING'
  | 'PENDING_REVIEW'
  | 'ESCALATED'
  | 'OVERRIDDEN'

export type WorkReviewStatus = 'NOT_REQUIRED' | 'PENDING' | 'APPROVED' | 'ESCALATED' | 'OVERRIDDEN'
export type WorkRequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED'

export type BenchReason =
  | 'NO_ASSIGNED_WORK'
  | 'WAITING_FOR_FEEDBACK'
  | 'BLOCKED'
  | 'TRAINING'
  | 'INTERNAL_SUPPORT'
  | 'OTHER'

export interface BenchRequestDTO {
  id: string
  userId: string
  date: string
  hours: number
  reason: BenchReason
  note: string | null
  status: WorkRequestStatus
  reviewedAt: string | null
  reviewNote: string | null
}

export interface WorkDayStatusDTO {
  id: string
  userId: string
  date: string
  expectedHours: number
  approvedWorkHours: number
  approvedBenchHours: number
  approvedLeaveHours: number
  missingHours: number
  status: WorkDayStatusState
  reviewStatus: WorkReviewStatus
  benchRequests: BenchRequestDTO[]
}

export interface WorkStatusReviewRow {
  user: UserSummary
  status: WorkDayStatusDTO
}

export type BulkBenchAction = 'DECLARE_SELF' | 'ADD' | 'APPROVE'
export type BulkBenchPeriod = 'WEEK' | 'MONTH'
export type BulkBenchScope = 'SELF' | 'MEMBER' | 'TEAM'

export interface BulkBenchPreviewRow {
  key: string
  user: UserSummary
  date: string
  requestId: string | null
  expectedHours: number
  approvedWorkHours: number
  approvedLeaveHours: number
  approvedBenchHours: number
  pendingBenchHours: number
  remainingHours: number
  proposedHours: number
  reason: BenchReason | null
  note: string | null
  eligible: boolean
  skipReason: string | null
}

export interface BulkBenchPreviewTotals {
  people: number
  eligibleRows: number
  skippedRows: number
  proposedHours: number
}

export interface BulkBenchPreview {
  action: BulkBenchAction
  periodStart: string
  periodEnd: string
  rows: BulkBenchPreviewRow[]
  totals: BulkBenchPreviewTotals
}

export type BulkBenchRowOutcome = 'CREATED' | 'APPROVED' | 'SKIPPED'

export interface BulkBenchRowResult {
  userId: string
  date: string
  requestId?: string
  outcome: BulkBenchRowOutcome
  message?: string
}

export interface BulkBenchConfirmResult {
  operationId: string
  created: number
  approved: number
  skipped: number
  results: BulkBenchRowResult[]
}
