import type { TeamMonthlyDay, TeamMonthlyDayState } from '../types'

const LEAVE_LABEL = {
  SICK: 'Sick',
  CASUAL: 'Casual',
  ANNUAL: 'Annual',
  OTHER: 'Other',
} as const

const DAY_TONE: Record<TeamMonthlyDayState, string> = {
  HOLIDAY: 'bg-cyan-200 text-cyan-950',
  HALF_HOLIDAY: 'bg-cyan-100 text-cyan-900',
  ON_TIME: 'bg-tag-green/60 text-tag-green-text',
  LATE: 'bg-tag-amber/70 text-tag-amber-text',
  LEAVE: 'bg-tag-blue/70 text-tag-blue-text',
  ABSENT: 'bg-tag-red/55 text-tag-red-text',
  MISSED_CHECKOUT: 'bg-tag-red/30 text-tag-red-text ring-1 ring-inset ring-tag-red-text/20',
  OFF_DAY: 'bg-warm text-muted',
  SCHEDULED: 'bg-surface text-muted',
}

export function formatMinutes(totalMinutes: number): string {
  if (totalMinutes < 60) return `${totalMinutes}m`
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  return minutes === 0 ? `${hours}h` : `${hours}h ${minutes}m`
}

export function formatHours(ms: number): string {
  return `${(ms / 3_600_000).toFixed(1)}h`
}

export function fullDateLabel(date: string): string {
  return new Date(`${date}T00:00:00`).toLocaleDateString([], {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })
}

export function dayStatusLabel(day: TeamMonthlyDay): string {
  if (day.holiday)
    return `${day.holiday.name} · ${day.holiday.days === 0.5 ? 'Half holiday' : 'Holiday'}`
  switch (day.state) {
    case 'HOLIDAY':
      return 'Holiday'
    case 'HALF_HOLIDAY':
      return 'Half holiday'
    case 'ON_TIME':
      return 'On time'
    case 'LATE':
      return `Late by ${formatMinutes(day.record?.lateMinutes ?? 0)}`
    case 'LEAVE':
      return day.record?.leaveReason ? `${LEAVE_LABEL[day.record.leaveReason]} leave` : 'Leave'
    case 'ABSENT':
      return 'Absent'
    case 'MISSED_CHECKOUT':
      return 'Missed checkout'
    case 'OFF_DAY':
      return 'Off day'
    case 'SCHEDULED':
      return 'Scheduled'
  }
}

export function dayTone(state: TeamMonthlyDayState): string {
  return DAY_TONE[state]
}

export function monthLabel(month: string): string {
  return new Date(`${month}-01T00:00:00`).toLocaleDateString([], {
    month: 'long',
    year: 'numeric',
  })
}
