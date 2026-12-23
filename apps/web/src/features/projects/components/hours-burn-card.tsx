import { formatHoursDuration } from '@/shared/lib/format'

const SERIF = { fontFamily: "'Instrument Serif', Georgia, serif" }

export function HoursBurnCard({ tracked, budget }: { tracked: number; budget: number }) {
  const hasBudget = budget > 0
  const pct = hasBudget ? Math.round((tracked / budget) * 100) : 0
  const over = tracked - budget

  const tone = !hasBudget
    ? { bar: 'bg-ink/30', text: 'text-muted', label: '' }
    : pct >= 100
      ? { bar: 'bg-red-500', text: 'text-red-600', label: `Over by ${formatHoursDuration(over)}` }
      : pct >= 80
        ? { bar: 'bg-amber-500', text: 'text-amber-600', label: `${100 - pct}% left` }
        : { bar: 'bg-emerald-500', text: 'text-emerald-600', label: `${100 - pct}% left` }

  return (
    <div className="bg-white border border-border rounded-xl p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted/70">Hours burn</h3>
        <div className="flex items-baseline gap-1.5">
          <span className="text-2xl text-ink tabular-nums" style={SERIF}>
            {formatHoursDuration(tracked) || '0m'}
          </span>
          {hasBudget && (
            <span className="text-sm text-muted tabular-nums">/ {formatHoursDuration(budget)}</span>
          )}
        </div>
      </div>

      {hasBudget ? (
        <>
          <div className="mt-3 h-2 rounded-full bg-warm overflow-hidden">
            <div
              className={`h-full rounded-full ${tone.bar} transition-all`}
              style={{ width: `${Math.min(pct, 100)}%` }}
            />
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[11px]">
            <span className={`font-medium ${tone.text}`}>{pct}% of budget</span>
            <span className={tone.text}>{tone.label}</span>
          </div>
        </>
      ) : (
        <p className="mt-2 text-[11px] text-muted">
          Tracked across the project. Set budget hours on deliverables to track burn.
        </p>
      )}
    </div>
  )
}
