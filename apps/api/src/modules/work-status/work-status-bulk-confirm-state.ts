import { formatBenchDuration } from './work-status-capacity'

export interface BulkBenchDailyConfirmRow {
  userId: string
  date: string
  hours: number
}

interface CapacitySnapshot {
  expectedHours: number
  approvedWorkHours: number
  approvedLeaveHours: number
  approvedBenchHours: number
}

interface RowSnapshot {
  remainingHours: number
  overridden: boolean
}

export function capacityFromSnapshot(snapshot: CapacitySnapshot, pendingHours: number): number {
  return Math.max(
    0,
    Math.round(
      (snapshot.expectedHours -
        snapshot.approvedWorkHours -
        snapshot.approvedLeaveHours -
        snapshot.approvedBenchHours -
        pendingHours) *
        100,
    ) / 100,
  )
}

export function validateConfirmRow(
  row: BulkBenchDailyConfirmRow,
  snapshot: RowSnapshot,
): { valid: true } | { valid: false; message: string } {
  if (snapshot.overridden) {
    return { valid: false, message: 'This work day has already been overridden' }
  }
  if (snapshot.remainingHours <= 0) {
    return { valid: false, message: 'No remaining hours to mark bench' }
  }
  if (row.hours > snapshot.remainingHours) {
    return {
      valid: false,
      message: `Bench time cannot exceed ${formatBenchDuration(snapshot.remainingHours)} remaining`,
    }
  }
  return { valid: true }
}
