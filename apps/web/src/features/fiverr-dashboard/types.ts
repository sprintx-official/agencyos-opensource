export type DateRangePreset =
  | 'today'
  | 'yesterday'
  | 'last7'
  | 'last30'
  | 'thisMonth'
  | 'lastMonth'
  | 'thisQuarter'
  | 'custom'

export interface DateRange {
  preset: DateRangePreset
  from: string
  to: string
}

export interface DashboardFilters {
  range: DateRange
  channelIds: string[]
  includeExcluded: boolean
}

type Trend = 'up' | 'down' | 'flat'
type KpiDeltaUnit = 'percent' | 'points'

export interface Kpi {
  key: string
  label: string
  value: number | null
  format: 'count' | 'percent' | 'currency'
  delta?: {
    value: number
    trend: Trend
    helper: string
    unit: KpiDeltaUnit
  }
  subtitle?: string
  subtitleMoney?: { amount: number; suffix: string }
  tone?: 'default' | 'positive' | 'negative'
}

export interface DealSizeBucket {
  key: string
  label: string
  count: number
}
