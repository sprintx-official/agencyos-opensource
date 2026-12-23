import type { CalendarItemSource, CalendarView } from './types'

export function isSameDay(d1: Date, d2: Date): boolean {
  return (
    d1.getFullYear() === d2.getFullYear() &&
    d1.getMonth() === d2.getMonth() &&
    d1.getDate() === d2.getDate()
  )
}

export function isToday(date: Date): boolean {
  return isSameDay(date, new Date())
}

export function getWeekStart(date: Date): Date {
  const d = new Date(date)
  const day = d.getDay()
  const diff = d.getDate() - day + (day === 0 ? -6 : 1)
  d.setDate(diff)
  d.setHours(0, 0, 0, 0)
  return d
}

export function getWeekDays(weekStart: Date): Date[] {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekStart)
    d.setDate(d.getDate() + i)
    return d
  })
}

export function getDateRange(view: CalendarView, currentDate: Date): { start: Date; end: Date } {
  if (view === 'week') {
    const weekStart = getWeekStart(currentDate)
    const weekEnd = new Date(weekStart)
    weekEnd.setDate(weekEnd.getDate() + 7)
    return { start: weekStart, end: weekEnd }
  }
  const start = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1)
  start.setDate(start.getDate() - 7)
  const end = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0)
  end.setDate(end.getDate() + 7)
  return { start, end }
}

export function formatViewTitle(view: CalendarView, currentDate: Date, weekDays?: Date[]): string {
  if (view === 'week' && weekDays) {
    const first = weekDays[0]
    const last = weekDays[6]
    const opts: Intl.DateTimeFormatOptions = { month: 'long' }
    if (first.getMonth() === last.getMonth()) {
      return `${first.toLocaleDateString('en-US', opts)} ${first.getDate()} - ${last.getDate()}, ${first.getFullYear()}`
    }
    return `${first.toLocaleDateString('en-US', opts)} ${first.getDate()} - ${last.toLocaleDateString('en-US', opts)} ${last.getDate()}, ${last.getFullYear()}`
  }
  return currentDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
}

export type SourceFilterKey = 'meeting' | 'deadline' | 'task' | 'reminder' | 'interview'

export const SOURCE_FILTER_GROUPS: Record<SourceFilterKey, CalendarItemSource[]> = {
  meeting: ['meeting'],
  deadline: ['deliverable_real_deadline', 'deliverable_internal_deadline'],
  task: ['task'],
  reminder: ['reminder', 'time_block'],
  interview: ['interview'],
}
