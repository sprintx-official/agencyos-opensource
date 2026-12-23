export type TimeEntryDraft = {
  userId: string
  hours: string
  date: string
  description: string
}

type NamedUser = { firstName: string; lastName: string }

export function today() {
  return new Date().toISOString().slice(0, 10)
}

export function entryDate(value: string) {
  return new Date(value).toISOString().slice(0, 10)
}

export function userName(user?: NamedUser | null) {
  return user ? `${user.firstName} ${user.lastName}` : 'Unknown'
}

export function initials(user?: NamedUser | null) {
  if (!user) return '?'
  return `${user.firstName[0] ?? ''}${user.lastName[0] ?? ''}`.toUpperCase()
}

export function parseDurationInput(input: string): number | null {
  const value = input.trim().toLowerCase()
  if (!value) return null

  const plain = Number(value)
  if (Number.isFinite(plain) && plain > 0) return Math.round(plain * 100) / 100

  let minutes = 0
  let matched = false
  const pattern = /(\d+(?:\.\d+)?)\s*(h|hr|hrs|hour|hours|m|min|mins|minute|minutes)(?![a-z])/g
  for (const match of value.matchAll(pattern)) {
    const amount = Number(match[1])
    const unit = match[2]
    if (!Number.isFinite(amount)) continue
    matched = true
    minutes += unit.startsWith('h') ? amount * 60 : amount
  }

  if (!matched || minutes <= 0) return null
  return Math.round((minutes / 60) * 100) / 100
}

export function toTimeEntryPayload(draft: TimeEntryDraft) {
  const hours = parseDurationInput(draft.hours)
  if (!draft.userId || hours == null) return null
  return {
    userId: draft.userId,
    hours,
    date: draft.date,
    description: draft.description.trim(),
  }
}
