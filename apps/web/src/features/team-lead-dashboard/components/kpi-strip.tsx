import { StatCard } from '@/shared/components/stat-card'
import { formatHoursDuration } from '@/shared/lib/format'
import type { Period } from '../lib/period'
import type { SummaryDTO } from '../types'

const PERIOD_WORD: Record<Period, string> = {
  day: 'today',
  week: 'this week',
  month: 'this month',
}

export function KpiStrip({ summary, period }: { summary: SummaryDTO; period: Period }) {
  const word = PERIOD_WORD[period]
  const hours = formatHoursDuration(summary.hoursTotal)
  const capacity = summary.capacityPercent

  let capacitySub: React.ReactNode = 'no working days'
  let capacityColor = 'text-ink'
  if (capacity !== null) {
    if (capacity > 100) {
      capacitySub = <span className="text-tag-red-text">overloaded</span>
      capacityColor = 'text-tag-red-text'
    } else if (capacity >= 85) {
      capacitySub = <span className="text-tag-amber-text">near full</span>
    } else {
      capacitySub = <span className="text-tag-green-text">healthy load</span>
    }
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
      <StatCard
        title={`Due ${word}`}
        value={summary.dueInPeriod}
        subtitle={
          summary.overdueDeliverables > 0 ? (
            <span className="text-tag-red-text">{summary.overdueDeliverables} overdue</span>
          ) : (
            'on schedule'
          )
        }
      />
      <StatCard
        title="Open tasks"
        value={summary.openTasks}
        subtitle={
          summary.highPriorityTasks > 0
            ? `${summary.highPriorityTasks} high priority`
            : 'none high priority'
        }
      />
      <StatCard title={`Hours ${word}`} value={hours} subtitle="tracked" />
      <StatCard
        title="Capacity"
        value={capacity === null ? '—' : `${capacity}%`}
        subtitle={capacitySub}
        colorClass={capacityColor}
      />
    </div>
  )
}
