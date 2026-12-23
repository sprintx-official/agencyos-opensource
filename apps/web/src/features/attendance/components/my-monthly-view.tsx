import { useState } from 'react'
import { useMyMonthlyAttendance } from '../api'
import { MyStatsStrip } from './my-stats-strip'
import { LoadingSpinner, PeriodNav, RecordsTable } from './my-attendance-shared'

function monthFromDate(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  return `${y}-${m}`
}

function shiftMonth(s: string, deltaMonths: number): string {
  const [y, m] = s.split('-').map(Number)
  const d = new Date(Date.UTC(y, m - 1 + deltaMonths, 1))
  return d.toISOString().slice(0, 7)
}

function monthLabel(monthStr: string): string {
  return new Date(monthStr + '-01T00:00:00').toLocaleDateString([], {
    month: 'long',
    year: 'numeric',
  })
}

export function MyMonthlyView() {
  const [month, setMonth] = useState(monthFromDate(new Date()))
  const { data, isLoading } = useMyMonthlyAttendance(month)

  return (
    <div>
      <div className="flex items-center justify-between gap-3 mb-4 flex-wrap">
        <h2 className="text-sm font-medium text-ink">Monthly — {monthLabel(month)}</h2>
        <PeriodNav
          label={monthLabel(month)}
          onPrev={() => setMonth((m) => shiftMonth(m, -1))}
          onNext={() => setMonth((m) => shiftMonth(m, 1))}
        />
      </div>

      {isLoading || !data ? (
        <LoadingSpinner />
      ) : (
        <>
          <MyStatsStrip stats={data.stats} />
          <RecordsTable
            records={data.records}
            emptyMessage="No attendance records for this month."
          />
        </>
      )}
    </div>
  )
}
