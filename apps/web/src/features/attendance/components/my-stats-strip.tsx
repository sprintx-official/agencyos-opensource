import type { MyMonthlyStats } from '../types'

interface Props {
  stats: MyMonthlyStats
}

function StatCard({
  label,
  value,
  tone,
}: {
  label: string
  value: string | number
  tone: 'green' | 'amber' | 'red' | 'neutral'
}) {
  const toneClass = {
    green: 'bg-tag-green/15 text-tag-green-text',
    amber: 'bg-tag-amber/20 text-tag-amber-text',
    red: 'bg-tag-red/15 text-tag-red-text',
    neutral: 'bg-warm text-ink',
  }[tone]
  return (
    <div className={`rounded-lg px-4 py-3 ${toneClass}`}>
      <div className="text-[10px] uppercase tracking-wide font-medium opacity-80">{label}</div>
      <div className="text-2xl font-semibold tabular-nums mt-0.5">{value}</div>
    </div>
  )
}

export function MyStatsStrip({ stats }: Props) {
  const leaveChips: { label: string; count: number }[] = [
    { label: 'Sick', count: stats.leaves.sick },
    { label: 'Casual', count: stats.leaves.casual },
    { label: 'Annual', count: stats.leaves.annual },
    { label: 'Other', count: stats.leaves.other },
  ].filter((c) => c.count > 0)

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
      <StatCard label="On time" value={stats.onTime} tone="green" />
      <StatCard label="Late" value={stats.late} tone="amber" />
      <StatCard label="No show" value={stats.noShow} tone="red" />
      <div className="rounded-lg px-4 py-3 bg-warm text-ink">
        <div className="text-[10px] uppercase tracking-wide font-medium opacity-80">
          Leaves ({stats.leaves.total})
        </div>
        {leaveChips.length === 0 ? (
          <div className="text-sm text-muted mt-1.5">No leaves</div>
        ) : (
          <div className="flex flex-wrap gap-1.5 mt-1.5">
            {leaveChips.map((c) => (
              <span
                key={c.label}
                className="inline-flex items-center rounded-md bg-white border border-border px-2 py-0.5 text-xs font-medium text-ink tabular-nums"
              >
                {c.label} {c.count}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
