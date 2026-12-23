import { Cell, Pie, PieChart, ResponsiveContainer } from 'recharts'
import { WidgetCard } from './widget-card'
import { UnestimatedTasksPopover } from './unestimated-tasks-popover'
import type { Period } from '../lib/period'
import type { CapacityDTO } from '../types'

const PERIOD_LABEL: Record<Period, string> = {
  day: 'Today',
  week: 'This week',
  month: 'This month',
}

function fmtHours(h: number): string {
  return `${Math.round(h * 10) / 10}h`
}

export function CapacityDonut({ data, period }: { data: CapacityDTO; period: Period }) {
  const { estimatedHours, availableHours, headroom, percent, unestimatedTasks } = data

  if (percent === null) {
    return (
      <WidgetCard title="Team capacity" meta={PERIOD_LABEL[period]}>
        <div className="flex flex-col items-center justify-center py-8 text-center">
          <p className="text-2xl text-muted">—</p>
          <p className="text-sm text-muted mt-1">Off day — no working days in this period</p>
        </div>
      </WidgetCard>
    )
  }

  const overloaded = percent > 100
  const used = Math.min(estimatedHours, availableHours)
  const free = Math.max(availableHours - estimatedHours, 0)
  const usedColor = overloaded
    ? 'var(--color-tag-red-text)'
    : percent >= 85
      ? 'var(--color-tag-amber-text)'
      : 'var(--color-accent)'
  const slices = [
    { key: 'used', value: used, color: usedColor },
    { key: 'free', value: free, color: 'var(--color-warm)' },
  ]

  return (
    <WidgetCard title="Team capacity" meta={PERIOD_LABEL[period]}>
      <div className="flex items-center gap-5">
        <div className="relative h-24 w-24 shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={slices}
                dataKey="value"
                innerRadius={34}
                outerRadius={46}
                startAngle={90}
                endAngle={-270}
                stroke="none"
              >
                {slices.map((s) => (
                  <Cell key={s.key} fill={s.color} />
                ))}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span
              className={`text-2xl font-semibold tabular-nums ${overloaded ? 'text-tag-red-text' : 'text-ink'}`}
            >
              {percent}%
            </span>
            <span className="text-[9px] uppercase tracking-wider text-muted">
              {overloaded ? 'overloaded' : 'loaded'}
            </span>
          </div>
        </div>

        <div className="flex-1 flex flex-col gap-2 text-[13px] text-muted">
          <div className="flex justify-between">
            <span>Estimated work</span>
            <span className="font-semibold text-ink tabular-nums">{fmtHours(estimatedHours)}</span>
          </div>
          <div className="flex justify-between">
            <span>Available</span>
            <span className="font-semibold text-ink tabular-nums">{fmtHours(availableHours)}</span>
          </div>
          <div className="flex justify-between">
            <span>Headroom</span>
            <span
              className={`font-semibold tabular-nums ${headroom < 0 ? 'text-tag-red-text' : 'text-tag-green-text'}`}
            >
              {fmtHours(headroom)}
            </span>
          </div>
        </div>
      </div>

      {unestimatedTasks.length > 0 && <UnestimatedTasksPopover tasks={unestimatedTasks} />}
    </WidgetCard>
  )
}
