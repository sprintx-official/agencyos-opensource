import { useState } from 'react'
import { Money } from '@/shared/components/money'
import {
  useFiverrRevenueAnalysis,
  type RevenueGroup,
  type RevenueDrilldownMetric,
} from '../use-fiverr-dashboard'
import type { DashboardFilters } from '../types'
import { RevenueDrilldownPanel } from './revenue-drilldown-panel'

function GroupCard({
  title,
  subtitle,
  group,
  highlight,
  onSelect,
}: {
  title: string
  subtitle: string
  group: RevenueGroup
  highlight?: boolean
  onSelect: () => void
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`text-left rounded-xl p-5 border transition-colors ${
        highlight
          ? 'bg-ink text-white border-ink hover:bg-ink/90'
          : 'bg-white border-border hover:border-ink/30'
      }`}
    >
      <p
        className={`text-xs uppercase tracking-wider font-medium ${highlight ? 'text-white/80' : 'text-muted'}`}
      >
        {title}
      </p>
      <p className="text-3xl font-semibold mt-2">
        <Money amount={group.totalRevenue} />
      </p>
      <p className={`text-xs mt-2 ${highlight ? 'text-white/75' : 'text-muted'}`}>{subtitle}</p>
      <div
        className={`mt-3 flex items-center gap-4 text-xs ${highlight ? 'text-white/90' : 'text-ink'}`}
      >
        <span>
          {group.orders} order{group.orders === 1 ? '' : 's'}
        </span>
        <span className={highlight ? 'text-white/40' : 'text-border'}>·</span>
        <span>
          avg <Money amount={group.avgOrderValue} />
        </span>
      </div>
    </button>
  )
}

export function RevenueAnalysisSection({ filters }: { filters: DashboardFilters }) {
  const query = useFiverrRevenueAnalysis(filters)
  const data = query.data
  const [metric, setMetric] = useState<RevenueDrilldownMetric | null>(null)

  return (
    <div className="mt-8">
      <div>
        <h2
          className="text-xl text-ink"
          style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
        >
          Revenue Analysis
        </h2>
        <p className="text-sm text-muted mt-1">
          Orders accepted in the selected range, split by new vs. older leads
        </p>
      </div>

      {query.isLoading || !data ? (
        <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="bg-white border border-border rounded-xl h-32 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-3">
          <GroupCard
            title="Total Revenue"
            subtitle="all orders accepted in range"
            group={data.total}
            highlight
            onSelect={() => setMetric('total')}
          />
          <GroupCard
            title="New Leads"
            subtitle="first contacted in this period"
            group={data.newLeads}
            onSelect={() => setMetric('new')}
          />
          <GroupCard
            title="Older Leads"
            subtitle="first contacted before this period"
            group={data.olderLeads}
            onSelect={() => setMetric('older')}
          />
        </div>
      )}

      <RevenueDrilldownPanel metric={metric} filters={filters} onClose={() => setMetric(null)} />
    </div>
  )
}
