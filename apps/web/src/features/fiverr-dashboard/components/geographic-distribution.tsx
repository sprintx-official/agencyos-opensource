import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import type { FiverrGeographicDistribution as GeographicDistributionData } from '../use-fiverr-dashboard'

interface GeographicDistributionProps {
  data: GeographicDistributionData | undefined
  loading: boolean
}

const SLICE_COLORS = [
  'var(--color-tag-blue-text)',
  'var(--color-tag-purple-text)',
  'var(--color-tag-green-text)',
  'var(--color-tag-amber-text)',
  'var(--color-accent)',
  'var(--color-tag-red-text)',
  'var(--color-muted)',
  'var(--color-border)',
]

export function GeographicDistribution({ data, loading }: GeographicDistributionProps) {
  if (loading || !data) {
    return <div className="bg-white border border-border rounded-xl p-5 h-72 animate-pulse" />
  }

  const { buckets, totalLeads } = data

  if (buckets.length === 0) {
    return (
      <div className="bg-white border border-border rounded-xl p-5">
        <Header total={0} />
        <p className="text-sm text-muted text-center py-12">
          No leads in this date range. Set a country on each account to see geographic distribution.
        </p>
      </div>
    )
  }

  const sorted = [...buckets].sort((a, b) => b.count - a.count)
  const top3 = sorted.filter((b) => b.key !== 'OTHER').slice(0, 3)
  const top3Count = top3.reduce((sum, b) => sum + b.count, 0)
  const top3Pct = totalLeads > 0 ? (top3Count / totalLeads) * 100 : 0
  const top3Names = top3.map((b) => b.label).join(' + ')

  return (
    <div className="bg-white border border-border rounded-xl p-5">
      <Header total={totalLeads} />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-center">
        <div className="lg:col-span-1 h-64 flex items-center justify-center">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={sorted}
                dataKey="count"
                nameKey="label"
                innerRadius={48}
                outerRadius={92}
                paddingAngle={1}
                stroke="var(--color-surface)"
                strokeWidth={2}
              >
                {sorted.map((_, i) => (
                  <Cell key={i} fill={SLICE_COLORS[i % SLICE_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip content={<PieTooltip total={totalLeads} />} />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="lg:col-span-1">
          <p className="text-[10px] uppercase tracking-wider font-medium text-muted mb-2">
            Markets
          </p>
          <ul className="space-y-1.5">
            {sorted.map((b, i) => (
              <li key={b.key} className="flex items-center gap-2 text-sm">
                <span
                  className="w-2.5 h-2.5 rounded-sm flex-shrink-0"
                  style={{ background: SLICE_COLORS[i % SLICE_COLORS.length] }}
                />
                <span className="text-ink flex-1 truncate">{b.label}</span>
                <span className="text-muted text-xs tabular-nums">
                  {totalLeads > 0 ? Math.round((b.count / totalLeads) * 100) : 0}%
                </span>
                <span className="text-ink font-medium tabular-nums w-8 text-right">{b.count}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="lg:col-span-1 flex flex-col gap-3">
          {top3.length > 0 && (
            <div className="bg-tag-blue text-tag-blue-text rounded-lg p-4">
              <span className="text-[10px] uppercase tracking-wider font-medium opacity-80">
                Primary Market Focus
              </span>
              <p className="text-base font-semibold mt-1 leading-snug">{top3Names}</p>
              <p className="text-xs opacity-90 mt-1">
                {top3Count} of {totalLeads} leads ({top3Pct.toFixed(1)}%)
              </p>
            </div>
          )}
          <div className="bg-tag-green text-tag-green-text rounded-lg p-4 flex-1">
            <span className="text-[10px] uppercase tracking-wider font-medium opacity-80">
              Recommendation
            </span>
            <p className="text-xs leading-relaxed mt-1.5">
              Focus marketing on the top 3 markets — strongest conversion potential. Invest in
              localized content and timezone-aligned outreach.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

function Header({ total }: { total: number }) {
  return (
    <div className="flex items-center justify-between mb-4">
      <div>
        <h3
          className="text-lg text-ink"
          style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
        >
          Geographic Distribution
        </h3>
        <p className="text-xs text-muted mt-0.5">Top markets by lead volume</p>
      </div>
      <div className="text-xs text-muted">
        <span className="text-ink font-medium">{total.toLocaleString()}</span> total leads
      </div>
    </div>
  )
}

interface PieTooltipProps {
  active?: boolean
  payload?: Array<{ name: string; value: number }>
  total: number
}

function PieTooltip({ active, payload, total }: PieTooltipProps) {
  if (!active || !payload?.length) return null
  const entry = payload[0]
  const pct = total > 0 ? Math.round((entry.value / total) * 100) : 0
  return (
    <div className="bg-white border border-border rounded-md px-3 py-2 shadow-md text-xs">
      <p className="font-medium text-ink">{entry.name}</p>
      <p className="text-muted mt-0.5">
        <span className="text-ink font-medium">{entry.value}</span> leads · {pct}%
      </p>
    </div>
  )
}
