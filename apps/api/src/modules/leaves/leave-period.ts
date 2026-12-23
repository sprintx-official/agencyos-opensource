import { LeaveError } from './leave-error'

export interface LeavePeriod {
  start: Date
  end: Date
}

const DAY_MS = 86_400_000

function anniversary(joiningDate: Date, year: number): Date {
  const month = joiningDate.getUTCMonth()
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
  return new Date(Date.UTC(year, month, Math.min(joiningDate.getUTCDate(), lastDay)))
}

export function anniversaryPeriod(joiningDate: Date, date: Date): LeavePeriod {
  if (date < joiningDate) {
    throw new LeaveError('BEFORE_EMPLOYMENT', 'The date is before the employee’s joining date')
  }
  const year = date.getUTCFullYear()
  const startYear = date < anniversary(joiningDate, year) ? year - 1 : year
  return {
    start: anniversary(joiningDate, startYear),
    end: anniversary(joiningDate, startYear + 1),
  }
}

export function daysInPeriod(
  request: { startDate: Date; endDate: Date; totalDays: unknown },
  period: LeavePeriod,
): number {
  const start = Math.max(request.startDate.getTime(), period.start.getTime())
  const end = Math.min(request.endDate.getTime(), period.end.getTime() - DAY_MS)
  if (end < start) return 0
  if (start === request.startDate.getTime() && end === request.endDate.getTime()) {
    return Number(request.totalDays)
  }
  return (end - start) / DAY_MS + 1
}

export function assertInLeavePeriod(start: Date, end: Date, period?: LeavePeriod): void {
  if (period ? end >= period.end : start.getUTCFullYear() !== end.getUTCFullYear()) {
    throw new LeaveError(
      'YEAR_CROSSING',
      period
        ? 'Leave crosses the employment anniversary. Split it into two requests.'
        : 'Request must start and end in the same year — split into two requests',
    )
  }
}
