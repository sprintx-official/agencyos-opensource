import type { YearlyAttendanceDay } from '@agencyos/types'
import { dayStatusLabel } from './monthly-attendance-helpers'

export const YEARLY_LEGEND = [
  { label: 'Casual', tone: 'bg-orange-600 text-white', code: 'C' },
  { label: 'Sick', tone: 'bg-rose-500 text-white', code: 'S' },
  { label: 'Annual', tone: 'bg-lime-700 text-white', code: 'A' },
  { label: 'Other leave', tone: 'bg-violet-500 text-white', code: 'O' },
  { label: 'Unpaid', tone: 'bg-yellow-300 text-yellow-950', code: 'U' },
  { label: 'Half day (leave type color)', tone: 'bg-white text-stone-700', code: '½' },
  { label: 'Short leave', tone: 'bg-sky-300 text-sky-950', code: '¼' },
  { label: 'Present', tone: 'bg-emerald-100 text-emerald-900', code: '·' },
  { label: 'Late', tone: 'bg-amber-200 text-amber-950', code: '' },
  { label: 'Absent', tone: 'bg-red-100 text-red-800', code: 'A' },
  { label: 'Missed checkout', tone: 'bg-pink-200 text-pink-900', code: '!' },
  { label: 'Off day', tone: 'bg-stone-200 text-stone-600', code: '' },
  { label: 'Scheduled', tone: 'bg-white text-stone-400', code: '' },
  { label: 'Not employed', tone: 'bg-stone-100 text-stone-400', code: '–' },
  { label: 'Holiday', tone: 'bg-cyan-200 text-cyan-950', code: 'H' },
  { label: 'Half holiday', tone: 'bg-cyan-100 text-cyan-900', code: 'H½' },
] as const

export function yearlyDayAppearance(day: YearlyAttendanceDay) {
  if (day.notEmployed) return YEARLY_LEGEND[13]
  if (day.holiday) return YEARLY_LEGEND[day.holiday.days === 1 ? 14 : 15]
  if (day.leave) {
    const typeAppearance =
      YEARLY_LEGEND[
        day.leave.type === 'CASUAL'
          ? 0
          : day.leave.type === 'SICK'
            ? 1
            : day.leave.type === 'ANNUAL'
              ? 2
              : 3
      ]
    if (day.leave.kind === 'HALF_DAY') return { ...typeAppearance, code: '½' }
    if (day.leave.isUnpaid) return YEARLY_LEGEND[4]
    if (day.leave.kind === 'SHORT') return YEARLY_LEGEND[6]
    return typeAppearance
  }
  switch (day.state) {
    case 'ON_TIME':
      return YEARLY_LEGEND[7]
    case 'LATE':
      return YEARLY_LEGEND[8]
    case 'ABSENT':
      return YEARLY_LEGEND[9]
    case 'MISSED_CHECKOUT':
      return YEARLY_LEGEND[10]
    case 'OFF_DAY':
      return YEARLY_LEGEND[11]
    default:
      return YEARLY_LEGEND[12]
  }
}

export function yearlyDayLabel(day: YearlyAttendanceDay): string {
  if (day.notEmployed) return 'Not employed yet'
  if (day.holiday)
    return `${day.holiday.name} · ${day.holiday.days === 1 ? '1 day holiday' : '0.5 day holiday'}`
  if (!day.leave) return dayStatusLabel(day)
  if (day.leave.kind === 'SHORT') return `Short leave${day.leave.isUnpaid ? ' · Unpaid' : ''}`
  const type = day.leave.type?.toLowerCase() ?? 'Other'
  const kind = day.leave.kind === 'HALF_DAY' ? 'Half day' : 'Full day'
  return `${kind} · ${type} leave${day.leave.isUnpaid ? ' · Unpaid' : ''}`
}

export function yearlyMonthLabel(month: string): string {
  return new Date(`${month}-01T00:00:00`).toLocaleDateString('en', { month: 'long' })
}
