import type { WorkDayStatusDTO } from '@agencyos/types'

export function formatBenchDuration(value: number): string {
  const totalMinutes = Math.max(0, Math.round(value * 60))
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  if (minutes === 0) return `${hours}h`
  if (hours === 0) return `${minutes}m`
  return `${hours}h ${minutes}m`
}

export function remainingBenchHours(
  status: WorkDayStatusDTO,
  options: { ignoreRequestId?: string } = {},
): number {
  const pendingBench = status.benchRequests
    .filter((request) => request.status === 'PENDING' && request.id !== options.ignoreRequestId)
    .reduce((sum, request) => sum + request.hours, 0)
  return Math.max(
    0,
    Math.round(
      (status.expectedHours -
        status.approvedWorkHours -
        status.approvedBenchHours -
        status.approvedLeaveHours -
        pendingBench) *
        100,
    ) / 100,
  )
}
