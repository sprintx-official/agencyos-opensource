export function formatDate(iso: string): string {
  return new Date(iso + (iso.length === 10 ? 'T00:00:00' : '')).toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

// Local midnight of a date, accepting bare 'YYYY-MM-DD' or a full ISO timestamp.
function localMidnight(iso: string): Date {
  const d = iso.length <= 10 ? new Date(iso + 'T00:00:00') : new Date(iso)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate())
}

export function daysUntil(iso: string): number {
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  return Math.round((localMidnight(iso).getTime() - today) / 86_400_000)
}
