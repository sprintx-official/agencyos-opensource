import type { KpiDelta } from '../../shared/lib/kpi-delta'

type KpiFormat = 'count' | 'percent' | 'currency'
type KpiTone = 'default' | 'positive' | 'negative'

export interface Kpi {
  key: string
  label: string
  value: number
  format: KpiFormat
  delta?: KpiDelta
  subtitle?: string
  tone?: KpiTone
}

export { pctChange, pointChange, ratePercent } from '../../shared/lib/kpi-delta'
