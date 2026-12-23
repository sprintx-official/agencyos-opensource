export type QuickReminderKey = 'twenty-minutes' | 'two-hours' | 'tomorrow' | 'next-week'

export function quickReminderDate(key: QuickReminderKey, now = new Date()): Date {
  const result = new Date(now)

  if (key === 'twenty-minutes') {
    result.setTime(result.getTime() + 20 * 60_000)
    return result
  }

  if (key === 'two-hours') {
    result.setTime(result.getTime() + 2 * 60 * 60_000)
    return result
  }

  if (key === 'tomorrow') {
    result.setDate(result.getDate() + 1)
  } else {
    const daysUntilNextMonday = (8 - result.getDay()) % 7 || 7
    result.setDate(result.getDate() + daysUntilNextMonday)
  }

  result.setHours(9, 0, 0, 0)
  return result
}

export function calendarMonthDays(month: Date): Date[] {
  const firstOfMonth = new Date(month.getFullYear(), month.getMonth(), 1)
  const firstGridDay = new Date(firstOfMonth)
  firstGridDay.setDate(firstGridDay.getDate() - firstGridDay.getDay())

  return Array.from({ length: 42 }, (_, index) => {
    const day = new Date(firstGridDay)
    day.setDate(firstGridDay.getDate() + index)
    return day
  })
}
