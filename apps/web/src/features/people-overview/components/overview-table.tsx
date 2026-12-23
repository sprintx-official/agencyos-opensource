import { useCallback, useMemo } from 'react'
import type { PeopleOverviewDayCell, PeopleOverviewRow } from '@agencyos/types'
import { UserAvatar } from '@/shared/components/user-avatar'
import { roleLabel } from '@/shared/lib/constants'
import { dayLabel, fmtHours } from '../lib/week'
import { usePolicy } from '@/shared/hooks/use-policy'
import { isoWeekdayOf } from '@agencyos/validation'

function heatClass(tracked: number): string {
  if (tracked <= 0) return ''
  if (tracked < 2) return 'bg-emerald-500/8'
  if (tracked < 4) return 'bg-emerald-500/15'
  if (tracked < 6) return 'bg-emerald-500/25'
  return 'bg-emerald-500/40'
}

function statusDot(cell: PeopleOverviewDayCell): { cls: string; title: string } {
  const s = cell.attendanceStatus
  if (s === 'MISSED_CHECKOUT' || s === 'NO_SHOW')
    return { cls: 'bg-red-500', title: 'Missed checkout' }
  if (cell.isLate) return { cls: 'bg-amber-500', title: 'Late' }
  if (cell.workedHours > 0 || s === 'CLOSED' || s === 'OPEN')
    return { cls: 'bg-emerald-500', title: 'Present' }
  if (cell.leaveHours > 0 || s === 'ON_LEAVE') return { cls: 'bg-blue-500', title: 'On leave' }
  return { cls: 'bg-transparent ring-1 ring-border', title: 'No record' }
}

function hasData(cell: PeopleOverviewDayCell): boolean {
  return (
    cell.trackedHours > 0 ||
    cell.workedHours > 0 ||
    cell.benchHours > 0 ||
    cell.leaveHours > 0 ||
    cell.isLate ||
    cell.attendanceStatus === 'MISSED_CHECKOUT' ||
    cell.attendanceStatus === 'NO_SHOW'
  )
}

function DayCell({
  cell,
  userId,
  onOpenDay,
}: {
  cell: PeopleOverviewDayCell
  userId: string
  onOpenDay: (userId: string, date: string) => void
}) {
  const dot = statusDot(cell)
  const empty =
    cell.trackedHours === 0 &&
    cell.workedHours === 0 &&
    cell.benchHours === 0 &&
    cell.leaveHours === 0
  return (
    <td className="px-1 py-0.5 align-top border-l border-border/50">
      <button
        type="button"
        onClick={() => onOpenDay(userId, cell.date)}
        className={`w-full text-left rounded-md px-1.5 py-1 transition-shadow hover:ring-1 hover:ring-ink/20 cursor-pointer ${heatClass(cell.trackedHours)}`}
      >
        <div className="flex items-center justify-between">
          <span
            className={`text-[14px] font-semibold tabular-nums ${empty ? 'text-muted/25' : 'text-ink'}`}
          >
            {empty ? '·' : fmtHours(cell.trackedHours)}
          </span>
          <span className={`w-1.5 h-1.5 rounded-full ${dot.cls}`} title={dot.title} />
        </div>
        <div className="flex items-center gap-x-1.5 text-[10px] tabular-nums leading-none min-h-2.5">
          {cell.workedHours > 0 && (
            <span className="text-muted">{fmtHours(cell.workedHours)}w</span>
          )}
          {cell.benchHours > 0 && (
            <span className="font-medium text-amber-600">{fmtHours(cell.benchHours)}b</span>
          )}
          {cell.leaveHours > 0 && (
            <span className="font-medium text-blue-600">{fmtHours(cell.leaveHours)}l</span>
          )}
        </div>
      </button>
    </td>
  )
}

function Count({ value, tone, title }: { value: number; tone: string; title: string }) {
  if (value === 0) return null
  return (
    <span className={tone} title={title}>
      {value}
    </span>
  )
}

function TotalCell({ row }: { row: PeopleOverviewRow }) {
  return (
    <td className="px-1 py-0.5 align-top border-l-2 border-border bg-surface/70">
      <div className="rounded-md px-1.5 py-1">
        <div className="flex items-center justify-between">
          <span className="text-[14px] font-semibold tabular-nums text-ink">
            {fmtHours(row.trackedHours)}
          </span>
          <span className="text-[9px] font-semibold uppercase tracking-wide text-muted/50">wk</span>
        </div>
        <div className="flex items-center gap-x-1.5 text-[10px] tabular-nums leading-none min-h-2.5">
          {row.workedHours > 0 && <span className="text-muted">{fmtHours(row.workedHours)}w</span>}
          {row.benchHours > 0 && (
            <span className="font-medium text-amber-600">{fmtHours(row.benchHours)}b</span>
          )}
          {row.leaveHours > 0 && (
            <span className="font-medium text-blue-600">{fmtHours(row.leaveHours)}l</span>
          )}
        </div>
        <div className="flex items-center gap-x-1.5 mt-0.5 text-[9.5px] font-medium tabular-nums">
          <Count value={row.daysPresent} tone="text-emerald-600" title="Days present" />
          <Count value={row.lateDays} tone="text-amber-600" title="Late days" />
          <Count value={row.missedCheckouts} tone="text-red-600" title="Missed checkouts" />
        </div>
      </div>
    </td>
  )
}

export function OverviewTable({
  days,
  rows,
  onOpenDay,
}: {
  days: string[]
  rows: PeopleOverviewRow[]
  onOpenDay: (userId: string, date: string) => void
}) {
  const { workingDays } = usePolicy()
  const isWeekend = useCallback(
    (date: string) => !workingDays.includes(isoWeekdayOf(date)),
    [workingDays],
  )
  const visibleDays = useMemo(() => {
    const withData = new Set<string>()
    for (const row of rows) for (const cell of row.daily) if (hasData(cell)) withData.add(cell.date)
    const kept = days.filter((date) => withData.has(date))
    return kept.length > 0 ? kept : days.filter((date) => !isWeekend(date))
  }, [days, rows, isWeekend])

  return (
    <table className="border-collapse min-w-max w-full">
      <thead>
        <tr className="text-[10px] font-semibold uppercase tracking-wide text-muted/70 bg-surface border-b border-border">
          <th className="sticky left-0 z-20 bg-surface px-4 py-2 text-left font-semibold min-w-44">
            Person
          </th>
          {visibleDays.map((date) => {
            const { weekday, day } = dayLabel(date)
            return (
              <th
                key={date}
                className={`px-2 py-2 text-center font-semibold border-l border-border/50 min-w-20 ${
                  isWeekend(date) ? 'text-muted/40' : ''
                }`}
              >
                {weekday} {day}
              </th>
            )
          })}
          <th className="px-2 py-2 text-center font-semibold border-l-2 border-border min-w-20">
            Total
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => {
          const name = `${row.user.firstName} ${row.user.lastName}`.trim()
          return (
            <tr key={row.user.id} className="border-b border-border/70 hover:bg-warm/20">
              <td className="sticky left-0 z-10 bg-white px-3 py-1 min-w-44">
                <div className="flex items-center gap-2.5">
                  <UserAvatar name={name} src={row.user.avatarUrl} userId={row.user.id} size="sm" />
                  <div className="min-w-0">
                    <div className="text-[13px] font-medium text-ink truncate leading-tight">
                      {name}
                    </div>
                    <div className="text-[11px] text-muted leading-tight">
                      {roleLabel[row.user.role]}
                    </div>
                  </div>
                </div>
              </td>
              {row.daily
                .filter((cell) => visibleDays.includes(cell.date))
                .map((cell) => (
                  <DayCell key={cell.date} cell={cell} userId={row.user.id} onOpenDay={onOpenDay} />
                ))}
              <TotalCell row={row} />
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}
