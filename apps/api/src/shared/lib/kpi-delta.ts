type KpiTrend = 'up' | 'down' | 'flat'
type KpiDeltaUnit = 'percent' | 'points'

export interface KpiDelta {
  value: number
  trend: KpiTrend
  helper: string
  unit: KpiDeltaUnit
}

export function pctChange(current: number, previous: number): KpiDelta {
  if (previous === 0 && current === 0)
    return { value: 0, trend: 'flat', helper: 'vs previous period', unit: 'percent' }
  if (previous === 0)
    return { value: 100, trend: 'up', helper: 'vs previous period (no baseline)', unit: 'percent' }
  const diff = ((current - previous) / previous) * 100
  const rounded = Math.round(diff * 10) / 10
  const trend: KpiTrend = rounded > 0.05 ? 'up' : rounded < -0.05 ? 'down' : 'flat'
  return { value: Math.abs(rounded), trend, helper: 'vs previous period', unit: 'percent' }
}

export function pointChange(current: number, previous: number): KpiDelta {
  const diff = Math.round((current - previous) * 10) / 10
  const trend: KpiTrend = diff > 0.05 ? 'up' : diff < -0.05 ? 'down' : 'flat'
  return { value: Math.abs(diff), trend, helper: 'vs previous period', unit: 'points' }
}

export function ratePercent(num: number, denom: number): number {
  if (denom <= 0) return 0
  return Math.round((num / denom) * 1000) / 10
}
