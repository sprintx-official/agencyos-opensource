import { useEffect, useRef, useState } from 'react'
import { Popover } from '@/shared/components/popover'
import type { TeamMonthlyDay } from '../types'
import { MonthlyDayDetails } from './monthly-day-details'
import { dayStatusLabel, dayTone, formatHours, fullDateLabel } from './monthly-attendance-helpers'

interface MonthlyCalendarDayProps {
  day: TeamMonthlyDay
  dayNumber: number
  onContextMenu?: (event: React.MouseEvent<HTMLButtonElement>) => void
}

export function MonthlyCalendarDay({ day, dayNumber, onContextMenu }: MonthlyCalendarDayProps) {
  const [open, setOpen] = useState(false)
  const anchorRef = useRef<HTMLButtonElement>(null)
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  function cancelClose() {
    if (closeTimer.current) clearTimeout(closeTimer.current)
  }

  function scheduleClose() {
    cancelClose()
    closeTimer.current = setTimeout(() => setOpen(false), 120)
  }

  useEffect(() => () => cancelClose(), [])

  const secondary = day.record?.totals.netMs
    ? formatHours(day.record.totals.netMs)
    : dayStatusLabel(day)

  return (
    <>
      <button
        ref={anchorRef}
        type="button"
        aria-label={`${fullDateLabel(day.date)}. ${dayStatusLabel(day)}`}
        onMouseEnter={() => {
          cancelClose()
          setOpen(true)
        }}
        onMouseLeave={scheduleClose}
        onFocus={() => setOpen(true)}
        onBlur={scheduleClose}
        onClick={() => setOpen(true)}
        onContextMenu={onContextMenu}
        className={`relative flex min-h-18 w-full cursor-pointer flex-col items-center justify-center rounded-md border border-border px-1 text-xs transition hover:-translate-y-px hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${dayTone(day.state)}`}
      >
        <span className="font-semibold">{dayNumber}</span>
        <span className="mt-0.5 max-w-full truncate text-[10px] font-medium opacity-85">
          {secondary}
        </span>
      </button>
      <Popover
        anchorRef={anchorRef}
        open={open}
        onClose={() => setOpen(false)}
        align="center"
        offset={6}
      >
        <div onMouseEnter={cancelClose} onMouseLeave={scheduleClose}>
          <MonthlyDayDetails day={day} />
        </div>
      </Popover>
    </>
  )
}
