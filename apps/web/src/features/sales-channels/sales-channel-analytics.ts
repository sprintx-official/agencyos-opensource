import type { ChannelAnalytics } from '@agencyos/types'

export type AnalyticsRangePreset = '7d' | '30d' | '90d' | 'all' | 'custom'

export interface AnalyticsDateRange {
  preset: AnalyticsRangePreset
  startDate: string
  endDate: string
}

export interface AnalyticsChartRow extends Omit<ChannelAnalytics, 'impressions' | 'clicks'> {
  impressions: number
  clicks: number
  label: string
  ctr: number
}

type BoundedPreset = Exclude<AnalyticsRangePreset, 'all' | 'custom'>

export function getPresetDateRange(preset: BoundedPreset, today = new Date()): AnalyticsDateRange {
  const days = preset === '7d' ? 7 : preset === '30d' ? 30 : 90
  const start = new Date(today)
  start.setDate(start.getDate() - (days - 1))

  return {
    preset,
    startDate: toLocalIsoDate(start),
    endDate: toLocalIsoDate(today),
  }
}

export function getAnalyticsParams(range: AnalyticsDateRange): {
  startDate?: string
  endDate?: string
} {
  if (range.preset === 'all') return {}
  return { startDate: range.startDate, endDate: range.endDate }
}

export function getAnalyticsRangeLabel(range: AnalyticsDateRange): string {
  if (range.preset === '7d') return 'Last 7 Days'
  if (range.preset === '30d') return 'Last 30 Days'
  if (range.preset === '90d') return 'Last 90 Days'
  if (range.preset === 'all') return 'All Time'
  return `${formatIsoDate(range.startDate)} – ${formatIsoDate(range.endDate)}`
}

export function calculateCtr(clicks: number, impressions: number): number {
  if (impressions <= 0) return 0
  return (clicks / impressions) * 100
}

export function formatCtr(clicks: number, impressions: number): string {
  return `${calculateCtr(clicks, impressions).toFixed(2)}%`
}

export function parseAnalyticsMetric(value: string, kind: 'integer' | 'decimal'): number | null {
  const trimmed = value.trim()
  if (!trimmed) return null

  const parsed = Number(trimmed)
  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new Error('Value must be zero or greater')
  }
  if (kind === 'integer' && !Number.isInteger(parsed)) {
    throw new Error('Value must be a whole number')
  }
  return parsed
}

export function normalizeAnalyticsRows(rows: ChannelAnalytics[]): AnalyticsChartRow[] {
  return [...rows]
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
    .map((row) => {
      const impressions = row.impressions ?? 0
      const clicks = row.clicks ?? 0
      return {
        ...row,
        impressions,
        clicks,
        label: new Date(row.date).toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
        }),
        ctr: calculateCtr(clicks, impressions),
      }
    })
}

function toLocalIsoDate(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function formatIsoDate(value: string): string {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, month - 1, day).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}
