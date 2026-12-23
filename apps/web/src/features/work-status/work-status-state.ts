import type { WorkDayStatusDTO, WorkStatusReviewRow } from '@agencyos/types'
import { formatDuration } from './components/duration-fields'

function round2(value: number): number {
  return Math.round(value * 100) / 100
}

function pendingBenchHours(status: WorkDayStatusDTO): number {
  return round2(
    status.benchRequests
      .filter((request) => request.status === 'PENDING')
      .reduce((sum, request) => sum + request.hours, 0),
  )
}

export function remainingBenchHoursForStatus(status: WorkDayStatusDTO): number {
  return Math.max(0, round2(status.missingHours - pendingBenchHours(status)))
}

export function buildWorkStatusSummary(status: WorkDayStatusDTO) {
  const pendingHours = pendingBenchHours(status)
  return {
    date: status.date,
    tracked: formatDuration(status.approvedWorkHours),
    bench: formatDuration(status.approvedBenchHours),
    leave: formatDuration(status.approvedLeaveHours),
    missing: formatDuration(status.missingHours),
    expected: formatDuration(status.expectedHours),
    pending: formatDuration(pendingHours),
    pendingHours,
    remainingHours: remainingBenchHoursForStatus(status),
  }
}

export function workStatusExceptions(rows: WorkStatusReviewRow[]): WorkStatusReviewRow[] {
  return rows.filter(
    (row) =>
      row.status.missingHours > 0 ||
      row.status.reviewStatus === 'PENDING' ||
      row.status.benchRequests.some((request) => request.status === 'PENDING'),
  )
}
