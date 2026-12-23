function timeToISO(anchorISO: string, time: string): string {
  const [h, m] = time.split(':').map(Number)
  const d = new Date(anchorISO)
  d.setHours(h, m, 0, 0)
  return d.toISOString()
}

export function isoToTime(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

export function durationLabel(startedAt: string | null, endedAt: string | null): string {
  if (!startedAt || !endedAt) return '—'
  const ms = new Date(endedAt).getTime() - new Date(startedAt).getTime()
  if (ms <= 0) return '—'
  const min = Math.round(ms / 60000)
  const h = Math.floor(min / 60)
  const m = min % 60
  return `${h}h ${String(m).padStart(2, '0')}m`
}

export function isoFromEdit(anchorISO: string, time: string): string | null {
  if (!time) return null
  return timeToISO(anchorISO, time)
}
