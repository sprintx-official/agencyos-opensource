import { addDaysDateOnly, todayDateOnly } from '@/shared/lib/date-only'

export function datePickerOptions(now = new Date()) {
  const today = todayDateOnly(now)
  const weekend = (6 - now.getDay() + 7) % 7
  const dates = [
    ['Today', 0],
    ['Tomorrow', 1],
    ['This weekend', weekend],
    ['Next week', (8 - now.getDay()) % 7 || 7],
    ['Next weekend', weekend + 7],
    ['2 weeks', 14],
    ['4 weeks', 28],
  ] as const
  return dates.map(([label, offset]) => {
    const date = addDaysDateOnly(today, offset)
    return {
      label,
      date,
      hint: new Date(`${date}T12:00:00`).toLocaleDateString(
        offset < 7 ? 'en-US' : 'en-GB',
        offset < 7 ? { weekday: 'short' } : { day: 'numeric', month: 'short' },
      ),
    }
  })
}

export function parsePickerDate(raw: string): string | null {
  const text = raw.trim().toLowerCase()
  const option = datePickerOptions().find((item) => item.label.toLowerCase() === text)
  if (option) return option.date
  const match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(text)
  if (!match) return null
  const date = `${match[1]}-${match[2].padStart(2, '0')}-${match[3].padStart(2, '0')}`
  const parsed = new Date(`${date}T00:00:00Z`)
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date ? date : null
}
