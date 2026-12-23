function addDaysStr(dateStr: string, days: number): string {
  const d = new Date(dateStr + 'T00:00:00.000Z')
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

export function weekEndOf(weekStart: string): string {
  return addDaysStr(weekStart, 6)
}

export function shiftWeek(weekStart: string, delta: number): string {
  return addDaysStr(weekStart, delta * 7)
}

export function formatWeekRange(weekStart: string): string {
  const start = new Date(weekStart + 'T00:00:00.000Z')
  const end = new Date(start)
  end.setUTCDate(end.getUTCDate() + 6)
  const fmt = (d: Date) =>
    d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
  return `${fmt(start)} – ${fmt(end)}`
}

export function dayLabel(dateStr: string): { weekday: string; day: string } {
  const d = new Date(dateStr + 'T00:00:00.000Z')
  return {
    weekday: d.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' }),
    day: d.toLocaleDateString('en-US', { day: 'numeric', timeZone: 'UTC' }),
  }
}

export function fmtHours(n: number): string {
  return n === 0 ? '0' : n.toFixed(n % 1 === 0 ? 0 : 1)
}
