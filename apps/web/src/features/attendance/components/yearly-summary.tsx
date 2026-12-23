import type { YearlyAttendanceDTO, YearlyAttendanceSummary } from '@agencyos/types'
import { yearlyMonthLabel } from './yearly-attendance-helpers'

const COLUMNS: { key: keyof YearlyAttendanceSummary; label: string; tone: string }[] = [
  { key: 'holidays', label: 'Holidays', tone: 'bg-cyan-50 text-cyan-800' },
  { key: 'casual', label: 'Casual', tone: 'bg-orange-50 text-orange-800' },
  { key: 'sick', label: 'Sick', tone: 'bg-rose-50 text-rose-700' },
  { key: 'annual', label: 'Annual', tone: 'bg-lime-50 text-lime-800' },
  { key: 'other', label: 'Other', tone: 'bg-violet-50 text-violet-700' },
  { key: 'unpaid', label: 'Unpaid', tone: 'bg-yellow-50 text-yellow-800' },
  { key: 'halfDay', label: 'Half day', tone: 'bg-lime-100 text-lime-800' },
  { key: 'shortLeave', label: 'Short', tone: 'bg-sky-50 text-sky-800' },
  { key: 'totalLeave', label: 'Total leave', tone: 'bg-warm text-ink' },
  { key: 'workedDays', label: 'Worked days', tone: 'bg-emerald-50 text-emerald-800' },
  { key: 'late', label: 'Late', tone: 'bg-amber-50 text-amber-800' },
  { key: 'absent', label: 'Absent', tone: 'bg-red-50 text-red-800' },
  { key: 'missedCheckouts', label: 'Missed checkout', tone: 'bg-pink-50 text-pink-800' },
]

export function YearlyTotals({ summary }: { summary: YearlyAttendanceSummary }) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7">
      {COLUMNS.map(({ key, label, tone }) => (
        <div key={key} className={`rounded-lg border border-black/5 px-4 py-3 ${tone}`}>
          <div className="text-2xl font-semibold tabular-nums">{summary[key]}</div>
          <div className="mt-1 text-[11px] font-medium">{label}</div>
        </div>
      ))}
    </div>
  )
}

export function YearlySummary({ data }: { data: YearlyAttendanceDTO }) {
  return (
    <section className="min-w-0 overflow-hidden rounded-xl border border-border bg-white">
      <div className="border-b border-border px-5 py-4">
        <h2 className="text-sm font-semibold text-ink">Monthly breakdown</h2>
        <p className="mt-1 text-xs text-muted">
          Leave in days · worked days from recorded attendance
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-225 text-xs tabular-nums">
          <thead>
            <tr>
              <th scope="col" className="px-4 py-3 text-left font-medium text-muted">
                Month
              </th>
              {COLUMNS.map(({ key, label, tone }) => (
                <th scope="col" key={key} className={`px-2 py-3 text-center font-medium ${tone}`}>
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.months.map((month) => (
              <tr key={month.month} className="border-t border-border hover:bg-surface">
                <th scope="row" className="px-4 py-3 text-left font-medium text-ink">
                  {yearlyMonthLabel(month.month)}
                </th>
                {COLUMNS.map(({ key }) => (
                  <td
                    key={key}
                    className={`px-2 py-3 text-center ${key === 'totalLeave' || key === 'workedDays' ? 'font-semibold text-ink' : 'text-muted'}`}
                  >
                    {month.summary[key] || '—'}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t border-border bg-surface font-semibold text-ink">
              <th scope="row" className="px-4 py-3 text-left">
                {data.year} total
              </th>
              {COLUMNS.map(({ key }) => (
                <td key={key} className="px-2 py-3 text-center">
                  {data.summary[key]}
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>
      <p className="border-t border-border px-5 py-3 text-[11px] leading-relaxed text-muted">
        Half day = 0.5 day; short leave = 0.25 day. Half-day and unpaid values are included in total
        leave and their leave categories. Short leave is included in total leave. Late days are
        included in worked days.
      </p>
    </section>
  )
}
