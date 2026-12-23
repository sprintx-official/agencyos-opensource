const dateFmt = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
})

const currencyFmt = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})

const DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}$/

export function formatDate(dateStr: string | Date | null | undefined): string {
  if (!dateStr) return ''
  const d =
    typeof dateStr === 'string'
      ? new Date(DATE_ONLY_RE.test(dateStr) ? `${dateStr}T00:00:00` : dateStr)
      : dateStr
  return dateFmt.format(d)
}

export function formatCurrency(amount: number | null | undefined): string {
  if (amount == null) return ''
  return currencyFmt.format(amount)
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`
}

export function formatHoursDuration(hours: number | null | undefined): string {
  if (hours == null || !Number.isFinite(hours)) return ''
  const sign = hours < 0 ? '-' : ''
  const totalMinutes = Math.round(Math.abs(hours) * 60)
  const h = Math.floor(totalMinutes / 60)
  const m = totalMinutes % 60
  return `${sign}${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

export function formatCompactDuration(ms: number | null | undefined): string {
  if (ms == null || !Number.isFinite(ms) || ms < 60_000) return '< 1m'
  const days = Math.floor(ms / 86_400_000)
  const hours = Math.floor((ms % 86_400_000) / 3_600_000)
  const minutes = Math.floor((ms % 3_600_000) / 60_000)
  const parts = [
    [days, 'd'],
    [hours, 'h'],
    [minutes, 'm'],
  ] as const
  return (
    parts
      .filter(([value]) => value > 0)
      .slice(0, 2)
      .map(([value, unit]) => `${value}${unit}`)
      .join(' ') || '< 1m'
  )
}
