import type { WeeklyHoursResponse, WeeklyHoursRow } from '@agencyos/types'
import { formatHoursDuration } from '@/shared/lib/format'

const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

function getDayDates(weekStart: string): string[] {
  const dates: string[] = []
  const start = new Date(weekStart + 'T00:00:00.000Z')
  for (let i = 0; i < 7; i++) {
    const d = new Date(start)
    d.setUTCDate(d.getUTCDate() + i)
    dates.push(d.toISOString().split('T')[0])
  }
  return dates
}

function groupRows(rows: WeeklyHoursRow[]) {
  const groups = new Map<
    string,
    {
      deliverableName: string
      projectName: string
      taskRows: WeeklyHoursRow[]
      directRow: WeeklyHoursRow | null
    }
  >()

  for (const row of rows) {
    const key = row.deliverableId || `project:${row.projectId}`
    if (!groups.has(key)) {
      groups.set(key, {
        deliverableName: row.deliverableName,
        projectName: row.projectName,
        taskRows: [],
        directRow: null,
      })
    }
    const group = groups.get(key)!
    if (row.taskId) {
      group.taskRows.push(row)
    } else {
      group.directRow = row
    }
  }

  return Array.from(groups.values())
}

function fmt(hours: number): string {
  return hours === 0 ? '' : formatHoursDuration(hours)
}

interface WeeklyHoursGridProps {
  data: WeeklyHoursResponse
  weekStart: string
  isLoading?: boolean
}

export function WeeklyHoursGrid({ data, weekStart, isLoading }: WeeklyHoursGridProps) {
  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="w-6 h-6 border-2 border-ink/20 border-t-ink rounded-full animate-spin" />
      </div>
    )
  }

  if (!data.rows.length) {
    if (data.benchTotal > 0) {
      const dates = getDayDates(weekStart)
      return (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <HoursHeader />
            <tbody>{benchRow(data, dates)}</tbody>
          </table>
        </div>
      )
    }
    return <p className="text-sm text-muted text-center py-10">No hours logged this week</p>
  }

  const dates = getDayDates(weekStart)
  const groups = groupRows(data.rows)

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <HoursHeaderRow />
        </thead>

        {groups.map((group, gi) => {
          const hasTaskRows = group.taskRows.length > 0

          return (
            <tbody key={gi}>
              <tr className="border-b border-border hover:bg-warm">
                <td className="py-2 pr-4 font-medium text-ink">
                  <span className="block truncate" title={group.deliverableName}>
                    {group.deliverableName}
                  </span>
                  <span className="block text-xs text-muted truncate" title={group.projectName}>
                    {group.projectName}
                  </span>
                </td>
                {dates.map((date) => {
                  const hours = hasTaskRows
                    ? group.taskRows.reduce((sum, r) => sum + (r.days[date] ?? 0), 0)
                    : (group.directRow?.days[date] ?? 0)
                  return (
                    <td
                      key={date}
                      className={`py-2 px-2 text-right tabular-nums ${hasTaskRows ? 'text-muted' : 'text-ink'}`}
                    >
                      {fmt(hours)}
                    </td>
                  )
                })}
                <td
                  className={`py-2 pl-2 text-right tabular-nums ${hasTaskRows ? 'text-muted' : 'text-ink font-medium'}`}
                >
                  {hasTaskRows
                    ? fmt(group.taskRows.reduce((sum, r) => sum + r.total, 0))
                    : fmt(group.directRow?.total ?? 0)}
                </td>
              </tr>

              {group.taskRows.map((row, ri) => (
                <tr key={ri} className="border-b border-border hover:bg-warm">
                  <td className="py-1.5 pr-4 pl-5 text-muted">
                    <span className="block truncate" title={row.taskTitle ?? undefined}>
                      {row.taskTitle}
                    </span>
                  </td>
                  {dates.map((date) => (
                    <td key={date} className="py-1.5 px-2 text-right tabular-nums text-muted">
                      {fmt(row.days[date] ?? 0)}
                    </td>
                  ))}
                  <td className="py-1.5 pl-2 text-right tabular-nums text-muted">
                    {fmt(row.total)}
                  </td>
                </tr>
              ))}
            </tbody>
          )
        })}

        <tfoot>
          {data.benchTotal > 0 && benchRow(data, dates)}
          <tr className="border-t border-border">
            <td className="py-2 pr-4 font-semibold text-ink">Daily Total</td>
            {dates.map((date) => (
              <td key={date} className="py-2 px-2 text-right tabular-nums font-medium text-ink">
                {fmt(data.dailyTotals[date] ?? 0)}
              </td>
            ))}
            <td className="py-2 pl-2 text-right tabular-nums font-semibold text-ink">
              {fmt(data.weekTotal)}
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  )
}

function HoursHeader() {
  return (
    <thead>
      <HoursHeaderRow />
    </thead>
  )
}

function HoursHeaderRow() {
  return (
    <tr className="border-b border-border text-left">
      <th className="py-2 pr-4 font-medium text-ink min-w-[180px]">Task / Deliverable</th>
      {DAY_LABELS.map((label) => (
        <th key={label} className="py-2 px-2 font-medium text-ink text-right tabular-nums w-12">
          {label}
        </th>
      ))}
      <th className="py-2 pl-2 font-medium text-ink text-right tabular-nums w-14">Total</th>
    </tr>
  )
}

function benchRow(data: WeeklyHoursResponse, dates: string[]) {
  return (
    <tr className="border-t border-border bg-warm/40">
      <td className="py-2 pr-4 font-medium text-ink">Bench</td>
      {dates.map((date) => (
        <td key={date} className="py-2 px-2 text-right tabular-nums text-muted">
          {fmt(data.benchDays[date] ?? 0)}
        </td>
      ))}
      <td className="py-2 pl-2 text-right tabular-nums font-medium text-ink">
        {fmt(data.benchTotal)}
      </td>
    </tr>
  )
}
