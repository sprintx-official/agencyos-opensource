import { useState, useMemo } from 'react'
import { useWeeklyHours } from '../api'
import { WeeklyHoursGrid } from './weekly-hours-grid'
import { getMonday } from '@/shared/lib/utils'
import { formatHoursDuration } from '@/shared/lib/format'
import type { WeeklyHoursResponse } from '@agencyos/types'

interface HoursSummaryCardProps {
  projectId?: string
  accountId?: string
}

const emptyData: WeeklyHoursResponse = {
  rows: [],
  dailyTotals: {},
  benchDays: {},
  weekTotal: 0,
  benchTotal: 0,
  user: { id: '', firstName: '', lastName: '' },
}

export function HoursSummaryCard({ projectId, accountId }: HoursSummaryCardProps) {
  const [showGrid, setShowGrid] = useState(false)
  const mondayStart = useMemo(() => getMonday(new Date()), [])
  const {
    data: hoursData,
    isLoading,
    isError,
  } = useWeeklyHours(undefined, mondayStart, { projectId, accountId })

  return (
    <>
      <div className="bg-white border border-border rounded-xl p-5">
        <p className="text-xs text-muted mb-1">Hours This Week</p>
        <p
          className="text-2xl font-semibold"
          style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
        >
          {isError ? '—' : hoursData ? formatHoursDuration(hoursData.weekTotal) : '...'}
        </p>
        <button
          onClick={() => setShowGrid(!showGrid)}
          className="text-xs text-muted hover:text-ink mt-1 transition-colors"
        >
          {showGrid ? 'Hide details' : 'View details'}
        </button>
      </div>
      {showGrid && (
        <div className="bg-white border border-border rounded-xl p-5">
          <h3 className="text-sm font-medium mb-3">Hours This Week</h3>
          {isError ? (
            <p className="text-sm text-red-600 text-center py-6">Failed to load hours</p>
          ) : (
            <WeeklyHoursGrid
              data={hoursData ?? emptyData}
              weekStart={mondayStart}
              isLoading={isLoading}
            />
          )}
        </div>
      )}
    </>
  )
}
