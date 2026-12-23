import { z } from 'zod'
import { todayLocalDate } from '../../attendance/attendance.service'

const DAY_MS = 86_400_000

export const companyDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a YYYY-MM-DD company date')

export function isRealDate(date: string): boolean {
  const ms = Date.parse(`${date}T00:00:00.000Z`)
  return !Number.isNaN(ms) && new Date(ms).toISOString().slice(0, 10) === date
}

export function companyToday(): string {
  return todayLocalDate().toISOString().slice(0, 10)
}

export function shiftDate(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00.000Z`) + days * DAY_MS).toISOString().slice(0, 10)
}

export function mondayOf(date: string): string {
  const weekday = (new Date(`${date}T00:00:00.000Z`).getUTCDay() + 6) % 7
  return shiftDate(date, -weekday)
}

export function utcDate(date: string): Date {
  return new Date(`${date}T00:00:00.000Z`)
}

export function rangeError(from: string, to: string, maxDays: number): string | null {
  if (!isRealDate(from) || !isRealDate(to)) return 'Dates must be real YYYY-MM-DD dates'
  const days = (Date.parse(to) - Date.parse(from)) / DAY_MS + 1
  if (days < 1) return 'from must be on or before to'
  if (days > maxDays) return `Use a range of at most ${maxDays} days`
  return null
}

export function personName(user: { firstName?: string | null; lastName?: string | null }) {
  return `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim()
}
