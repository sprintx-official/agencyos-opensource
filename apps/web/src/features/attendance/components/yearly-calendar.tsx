import { useState } from 'react'
import type { YearlyAttendanceDay, YearlyAttendanceMonth } from '@agencyos/types'
import { Popover } from '@/shared/components/popover'
import { todayLocalStr } from './date-helpers'
import { MonthlyDayDetails } from './monthly-day-details'
import {
  YEARLY_LEGEND,
  yearlyDayAppearance,
  yearlyDayLabel,
  yearlyMonthLabel,
} from './yearly-attendance-helpers'

export function YearlyCalendar({
  months,
  onManageLeave,
  onAddAttendance,
}: {
  months: YearlyAttendanceMonth[]
  onManageLeave?: (day: YearlyAttendanceDay) => void
  onAddAttendance?: (day: YearlyAttendanceDay) => void
}) {
  const [selected, setSelected] = useState<YearlyAttendanceDay | null>(null)
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null)
  return (
    <section className="min-w-0 rounded-xl border border-border bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-4">
        <h2 className="text-sm font-semibold text-ink">Year at a glance</h2>
        <span className="text-xs text-muted">
          {onManageLeave
            ? 'Select or right-click a day to manage attendance or leave'
            : 'Select a day for details'}
        </span>
      </div>
      <div className="overflow-x-auto p-4">
        <table className="w-full min-w-210 table-fixed border-separate border-spacing-0.5 text-center text-xs">
          <caption className="sr-only">
            Yearly leave and attendance calendar by month and day
          </caption>
          <thead>
            <tr>
              <th scope="col" className="w-24" aria-label="Month" />
              {Array.from({ length: 31 }, (_, index) => (
                <th scope="col" key={index} className="h-7 font-medium text-muted">
                  {index + 1}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {months.map((month) => (
              <tr key={month.month}>
                <th
                  scope="row"
                  className="sticky left-0 z-10 bg-white pr-3 text-right text-xs font-medium text-ink"
                >
                  {yearlyMonthLabel(month.month)}
                </th>
                {Array.from({ length: 31 }, (_, index) => {
                  const day = month.days[index]
                  if (!day)
                    return (
                      <td
                        key={index}
                        aria-label="Not applicable"
                        className="rounded-sm bg-stone-50"
                        style={{
                          backgroundImage:
                            'repeating-linear-gradient(135deg, transparent, transparent 3px, #e7e5e4 3px, #e7e5e4 4px)',
                        }}
                      />
                    )
                  const appearance = yearlyDayAppearance(day)
                  return (
                    <td key={day.date}>
                      <button
                        type="button"
                        aria-label={`${day.date}: ${yearlyDayLabel(day)}`}
                        aria-pressed={selected?.date === day.date}
                        title={`${day.date}: ${yearlyDayLabel(day)}`}
                        onContextMenu={
                          onManageLeave && !day.notEmployed
                            ? (event) => {
                                event.preventDefault()
                                setAnchor(event.currentTarget)
                                setSelected(day)
                              }
                            : undefined
                        }
                        onClick={(event) => {
                          setAnchor(event.currentTarget)
                          setSelected(day)
                        }}
                        className={`h-8 w-full cursor-pointer rounded-sm border border-black/5 text-[11px] font-semibold transition hover:ring-2 hover:ring-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${appearance.tone} ${selected?.date === day.date ? 'ring-2 ring-accent' : ''}`}
                      >
                        {appearance.code}
                      </button>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-2 border-t border-border px-5 py-4">
        {YEARLY_LEGEND.map(({ label, tone, code }) => (
          <span key={label} className="inline-flex items-center gap-1.5 text-[11px] text-muted">
            <span
              className={`flex h-4 w-4 items-center justify-center rounded-sm border border-black/5 text-[10px] ${tone}`}
            >
              {code}
            </span>
            {label}
          </span>
        ))}
        <span className="text-[11px] text-muted">Striped: not applicable</span>
      </div>
      <Popover
        anchorElement={anchor}
        open={selected !== null}
        onClose={() => setSelected(null)}
        align="center"
        offset={8}
      >
        {selected && (
          <div>
            <MonthlyDayDetails day={selected} />
            {onAddAttendance &&
              !selected.notEmployed &&
              !selected.record &&
              selected.date <= todayLocalStr() && (
                <div className="w-72 border border-border bg-white px-3.5 py-3">
                  <button
                    data-manage="teamAttendance"
                    type="button"
                    className="cursor-pointer text-xs font-medium text-accent hover:underline"
                    onClick={() => {
                      onAddAttendance(selected)
                      setSelected(null)
                      setAnchor(null)
                    }}
                  >
                    Add attendance…
                  </button>
                </div>
              )}
            {onManageLeave && !selected.notEmployed && (
              <div className="w-72 border border-border bg-white px-3.5 py-3">
                <button
                  data-manage="teamAttendance"
                  type="button"
                  className="cursor-pointer text-xs font-medium text-accent hover:underline"
                  onClick={() => {
                    onManageLeave(selected)
                    setSelected(null)
                    setAnchor(null)
                  }}
                >
                  {selected.leave || selected.record?.leaveReason || selected.status === 'ON_LEAVE'
                    ? 'Update leave…'
                    : 'Add leave…'}
                </button>
              </div>
            )}
            {(selected.leave || selected.notEmployed) && (
              <div className="w-72 rounded-b-xl border border-t-0 border-border bg-white px-3.5 py-3 text-xs text-ink shadow-xl">
                <p className="font-medium">{yearlyDayLabel(selected)}</p>
                {selected.leave?.half && (
                  <p className="mt-1 text-muted">
                    {selected.leave.half === 'FIRST' ? 'First half' : 'Second half'}
                  </p>
                )}
                {selected.leave?.shortStart && (
                  <p className="mt-1 text-muted">
                    {selected.leave.shortStart} – {selected.leave.shortEnd}
                  </p>
                )}
                {selected.leave?.reason && (
                  <p className="mt-1 text-muted">{selected.leave.reason}</p>
                )}
              </div>
            )}
          </div>
        )}
      </Popover>
    </section>
  )
}
