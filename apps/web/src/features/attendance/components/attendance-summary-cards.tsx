import type { TeamDailySummary } from '../types'

const metricStyles: Record<keyof TeamDailySummary, string> = {
  totalStrength: 'text-ink',
  present: 'text-tag-green-text',
  notPresent: 'text-tag-red-text',
  late: 'text-tag-amber-text',
  onLeave: 'text-muted',
  remote: 'text-tag-blue-text',
  holidays: 'text-cyan-800',
}

export function TodayAttendanceCard({ summary }: { summary: TeamDailySummary }) {
  const metrics: { key: keyof TeamDailySummary; label: string }[] = [
    { key: 'totalStrength', label: 'Total Strength' },
    { key: 'present', label: 'Present' },
    { key: 'notPresent', label: 'Not Present' },
    { key: 'late', label: 'Late' },
    { key: 'onLeave', label: 'On Leave' },
    { key: 'remote', label: 'Remote' },
    { key: 'holidays', label: 'Holiday' },
  ]

  return (
    <div className="rounded-xl border border-border bg-white p-5">
      <h3
        className="text-lg leading-tight text-ink"
        style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
      >
        Today’s Attendance
      </h3>
      <div className="mt-4 grid grid-cols-2 overflow-hidden rounded-lg border border-border">
        {metrics.map(({ key, label }, index) => (
          <div
            key={key}
            className={`px-3 py-3 ${index === 6 ? 'col-span-2' : index % 2 === 0 ? 'border-r' : ''} ${index < 6 ? 'border-b' : ''} border-border`}
          >
            <p className="text-[10px] font-medium uppercase tracking-wider text-muted">{label}</p>
            <p className={`mt-1 text-2xl font-semibold tabular-nums ${metricStyles[key]}`}>
              {summary[key] ?? 0}
            </p>
          </div>
        ))}
      </div>
    </div>
  )
}
