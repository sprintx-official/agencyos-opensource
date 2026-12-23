import type { Kpi } from '../types'
import { KpiCard } from './kpi-card'
import type { FiverrDrilldownMetric } from '../use-fiverr-dashboard'

const DRILLDOWN_KEYS = new Set<string>([
  'totalLeads',
  'conversion',
  'inProgress',
  'lost',
  'pipelineValue',
  'avgDealSize',
])

function isFiverrClickable(kpi: Kpi): FiverrDrilldownMetric | null {
  return DRILLDOWN_KEYS.has(kpi.key) ? (kpi.key as FiverrDrilldownMetric) : null
}

export function FiverrKpiStrip({
  kpis,
  onDrilldown,
}: {
  kpis: Kpi[]
  onDrilldown: (metric: FiverrDrilldownMetric) => void
}) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
      {kpis.map((kpi) => (
        <KpiCard
          key={kpi.key}
          kpi={kpi}
          onDrilldown={onDrilldown}
          isClickable={isFiverrClickable}
        />
      ))}
    </div>
  )
}
