import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { Period } from '../lib/period'
import { isCurrentPeriod, periodLabel, shiftPeriod } from '../lib/period'

const PERIODS: { key: Period; label: string }[] = [
  { key: 'day', label: 'Day' },
  { key: 'week', label: 'Week' },
  { key: 'month', label: 'Month' },
]

interface PeriodSwitcherProps {
  period: Period
  date: Date
  onPeriodChange: (period: Period) => void
  onDateChange: (date: Date) => void
}

export function PeriodSwitcher({
  period,
  date,
  onPeriodChange,
  onDateChange,
}: PeriodSwitcherProps) {
  const atToday = isCurrentPeriod(period, date)
  const label = period === 'day' && atToday ? 'Today' : periodLabel(period, date)

  return (
    <div className="flex items-center gap-2">
      <div className="inline-flex items-center bg-white border border-border rounded-lg overflow-hidden">
        <button
          type="button"
          aria-label="Previous"
          onClick={() => onDateChange(shiftPeriod(period, date, -1))}
          className="h-8 w-8 grid place-items-center text-muted hover:bg-warm hover:text-ink transition-colors"
        >
          <ChevronLeft size={16} />
        </button>
        <button
          type="button"
          title="Jump to today"
          onClick={() => onDateChange(new Date())}
          className="h-8 px-3 text-xs font-medium text-ink tabular-nums text-center border-x border-border hover:bg-warm transition-colors min-w-26"
        >
          {label}
        </button>
        <button
          type="button"
          aria-label="Next"
          onClick={() => onDateChange(shiftPeriod(period, date, 1))}
          className="h-8 w-8 grid place-items-center text-muted hover:bg-warm hover:text-ink transition-colors"
        >
          <ChevronRight size={16} />
        </button>
      </div>

      <div className="inline-flex items-center border border-border rounded-lg overflow-hidden divide-x divide-border">
        {PERIODS.map((p) => (
          <button
            key={p.key}
            type="button"
            onClick={() => onPeriodChange(p.key)}
            className={`px-3 h-8 text-xs font-medium transition-colors ${
              period === p.key ? 'bg-accent text-white' : 'bg-white text-ink hover:bg-warm'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>
    </div>
  )
}
