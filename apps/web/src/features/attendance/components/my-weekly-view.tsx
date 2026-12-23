import { useState } from 'react'
import { useMyWeeklyAttendance } from '../api'
import { MyStatsStrip } from './my-stats-strip'
import { LoadingSpinner, PeriodNav, RecordsTable } from './my-attendance-shared'
import { localDateStr } from './date-helpers'

function mondayOf(d: Date): string {
  const day = d.getDay()
  const monday = new Date(d)
  monday.setDate(d.getDate() - ((day + 6) % 7))
  return localDateStr(monday)
}

function shiftDateStr(s: string, deltaDays: number): string {
  const [y, m, day] = s.split('-').map(Number)
  const d = new Date(y, m - 1, day + deltaDays)
  return localDateStr(d)
}

function weekRangeLabel(weekStart: string): string {
  const [y, m, d] = weekStart.split('-').map(Number)
  const start = new Date(y, m - 1, d)
  const end = new Date(y, m - 1, d + 6)
  const startLabel = start.toLocaleDateString([], { month: 'short', day: 'numeric' })
  const endLabel = end.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })
  return `${startLabel} – ${endLabel}`
}

export function MyWeeklyView() {
  const [weekStart, setWeekStart] = useState(mondayOf(new Date()))
  const { data, isLoading } = useMyWeeklyAttendance(weekStart)

  return (
    <div>
      <div className="flex items-center justify-between gap-3 mb-4 flex-wrap">
        <h2 className="text-sm font-medium text-ink">Weekly — {weekRangeLabel(weekStart)}</h2>
        <PeriodNav
          label={weekRangeLabel(weekStart)}
          onPrev={() => setWeekStart((w) => shiftDateStr(w, -7))}
          onNext={() => setWeekStart((w) => shiftDateStr(w, 7))}
        />
      </div>

      {isLoading || !data ? (
        <LoadingSpinner />
      ) : (
        <>
          <MyStatsStrip stats={data.stats} />
          <RecordsTable
            records={data.records}
            emptyMessage="No attendance records for this week."
          />
        </>
      )}
    </div>
  )
}
