export type Period = 'day' | 'week' | 'month'

interface PeriodRange {
  start: Date
  end: Date
}

function startOfDay(date: Date): Date {
  const d = new Date(date)
  d.setHours(0, 0, 0, 0)
  return d
}

function getWeekStart(date: Date): Date {
  const d = startOfDay(date)
  const day = d.getDay()
  const diff = d.getDate() - day + (day === 0 ? -6 : 1)
  d.setDate(diff)
  return d
}

function getPeriodRange(period: Period, date: Date): PeriodRange {
  if (period === 'week') {
    const start = getWeekStart(date)
    const end = new Date(start)
    end.setDate(end.getDate() + 7)
    return { start, end }
  }
  if (period === 'month') {
    const start = new Date(date.getFullYear(), date.getMonth(), 1)
    const end = new Date(date.getFullYear(), date.getMonth() + 1, 1)
    return { start, end }
  }
  const start = startOfDay(date)
  const end = new Date(start)
  end.setDate(end.getDate() + 1)
  return { start, end }
}

export function shiftPeriod(period: Period, date: Date, dir: -1 | 1): Date {
  const d = new Date(date)
  if (period === 'day') d.setDate(d.getDate() + dir)
  else if (period === 'week') d.setDate(d.getDate() + dir * 7)
  else {
    d.setDate(1)
    d.setMonth(d.getMonth() + dir)
  }
  return d
}

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

export function isCurrentPeriod(period: Period, date: Date): boolean {
  const today = new Date()
  if (period === 'day') return isSameDay(date, today)
  const { start, end } = getPeriodRange(period, date)
  return today >= start && today < end
}

export function periodLabel(period: Period, date: Date): string {
  if (period === 'day') {
    return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
  }
  if (period === 'week') {
    const { start } = getPeriodRange(period, date)
    const last = new Date(start)
    last.setDate(last.getDate() + 6)
    const opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }
    if (start.getMonth() === last.getMonth()) {
      return `${start.toLocaleDateString('en-US', { month: 'short' })} ${start.getDate()} – ${last.getDate()}`
    }
    return `${start.toLocaleDateString('en-US', opts)} – ${last.toLocaleDateString('en-US', opts)}`
  }
  return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
}
