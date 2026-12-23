import type { BulkBenchPeriod } from '@agencyos/types'

interface BulkBenchDatePeriod {
  start: string
  end: string
  dates: string[]
}

function parseDate(value: string): Date {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day))
}

function formatDate(value: Date): string {
  return value.toISOString().slice(0, 10)
}

function addDays(value: Date, days: number): Date {
  const next = new Date(value)
  next.setUTCDate(next.getUTCDate() + days)
  return next
}

function datesBetween(start: Date, end: Date): string[] {
  const dates: string[] = []
  for (let date = start; date <= end; date = addDays(date, 1)) {
    dates.push(formatDate(date))
  }
  return dates
}

export function getBulkBenchPeriod(
  anchorDate: string,
  period: BulkBenchPeriod,
): BulkBenchDatePeriod {
  const anchor = parseDate(anchorDate)
  let start: Date
  let end: Date
  if (period === 'WEEK') {
    const weekday = anchor.getUTCDay() || 7
    start = addDays(anchor, 1 - weekday)
    end = addDays(start, 6)
  } else {
    start = new Date(Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth(), 1))
    end = new Date(Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth() + 1, 0))
  }
  return { start: formatDate(start), end: formatDate(end), dates: datesBetween(start, end) }
}

export function companyDateString(now: Date, offsetMinutes: number): string {
  return new Date(now.getTime() + offsetMinutes * 60_000).toISOString().slice(0, 10)
}
