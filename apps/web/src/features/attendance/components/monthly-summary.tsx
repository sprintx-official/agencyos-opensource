import type { AttendanceTotals, TeamMonthlySummary as MonthlySummaryDTO } from '@agencyos/types'
import { formatHours, formatMinutes } from './monthly-attendance-helpers'

interface MonthlySummaryProps {
  summary: MonthlySummaryDTO
  totals: AttendanceTotals
}

export function MonthlySummary({ summary, totals }: MonthlySummaryProps) {
  const leaveDetail = [
    { label: 'Sick', count: summary.leaves.sick },
    { label: 'Casual', count: summary.leaves.casual },
    { label: 'Annual', count: summary.leaves.annual },
    { label: 'Other', count: summary.leaves.other },
  ]
    .filter((item) => item.count > 0)
    .map((item) => `${item.label} ${item.count}`)
    .join(' · ')

  const attendance = [
    {
      label: 'Present',
      value: `${summary.present} / ${summary.scheduledWorkdays}`,
      detail: 'scheduled workdays',
    },
    { label: 'On time', value: summary.onTime, detail: 'days' },
    {
      label: 'Late',
      value: summary.late,
      detail: summary.totalLateMinutes > 0 ? formatMinutes(summary.totalLateMinutes) : 'days',
    },
    { label: 'Leave', value: summary.leaves.total, detail: leaveDetail || 'days' },
    { label: 'Holidays', value: summary.holidays ?? 0, detail: 'paid days' },
    { label: 'Absent', value: summary.absent, detail: 'days' },
    { label: 'Missed checkout', value: summary.missedCheckouts, detail: 'days' },
  ]

  const time = [
    ['Total net', totals.netMs],
    ['Office', totals.officeMs],
    ['Remote', totals.remoteMs],
    ['Break', totals.breakMs],
  ] as const

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-7">
        {attendance.map((item) => (
          <div
            key={item.label}
            className="min-w-0 rounded-lg border border-border bg-surface px-3 py-2.5"
          >
            <div className="text-[10px] font-medium uppercase tracking-wide text-muted">
              {item.label}
            </div>
            <div className="mt-0.5 text-base font-semibold tabular-nums text-ink">{item.value}</div>
            <div className="mt-0.5 truncate text-[10px] text-muted" title={item.detail}>
              {item.detail}
            </div>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-2 divide-x divide-border rounded-lg border border-border bg-white sm:grid-cols-4">
        {time.map(([label, value]) => (
          <div key={label} className="px-3 py-2 first:border-0 max-sm:[&:nth-child(3)]:border-l-0">
            <div className="text-[10px] font-medium uppercase tracking-wide text-muted">
              {label}
            </div>
            <div className="mt-0.5 text-sm font-semibold tabular-nums text-ink">
              {formatHours(value)}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
