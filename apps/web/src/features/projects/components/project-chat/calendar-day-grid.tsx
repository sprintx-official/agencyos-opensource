import { useEffect, useRef, useState } from 'react'
import type { CalendarItem } from '@agencyos/types'
import { SOURCE_COLORS } from '@/features/calendar/types'

export interface BusyBlock {
  start: string
  end: string
}

export interface CalendarGridColumn {
  id: string
  label: string
  sublabel?: string
  date: Date
  isToday?: boolean
  items?: CalendarItem[]
  busy?: BusyBlock[]
  onSlotClick?: (time: Date) => void
}

const HOUR_HEIGHT = 44
const DAY_HOURS = 24
const NOW_TICK_MS = 60_000

function minutesFromMidnight(value: Date, date: Date) {
  const dayStart = new Date(date)
  dayStart.setHours(0, 0, 0, 0)
  return (value.getTime() - dayStart.getTime()) / 60000
}

function blockStyle(from: Date, to: Date, date: Date) {
  const top = Math.max(0, minutesFromMidnight(from, date)) * (HOUR_HEIGHT / 60)
  const bottom = Math.min(DAY_HOURS * 60, minutesFromMidnight(to, date)) * (HOUR_HEIGHT / 60)
  return { top, height: Math.max(16, bottom - top) }
}

function formatHour(hour: number) {
  if (hour === 0) return '12 AM'
  if (hour === 12) return '12 PM'
  return hour < 12 ? `${hour} AM` : `${hour - 12} PM`
}

function formatTime(value: Date) {
  return value.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
}

function isTimed(item: CalendarItem) {
  return !item.isAllDay && !!item.endTime
}

export function CalendarDayGrid({
  columns,
  onItemClick,
}: {
  columns: CalendarGridColumn[]
  onItemClick?: (item: CalendarItem) => void
}) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), NOW_TICK_MS)
    return () => clearInterval(id)
  }, [])

  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = 7 * HOUR_HEIGHT
  }, [])

  const hasAllDay = columns.some((column) => (column.items ?? []).some((i) => !isTimed(i)))

  return (
    <div className="flex flex-1 min-h-0 flex-col overflow-hidden rounded-lg border border-border">
      <div ref={scrollRef} className="flex-1 min-h-0 overflow-y-auto">
        <div className="sticky top-0 z-20 bg-surface">
          <div className="flex border-b border-border">
            <div className="w-14 shrink-0" />
            {columns.map((column) => (
              <div
                key={column.id}
                className="flex-1 min-w-0 border-l border-border px-2 py-1.5 text-center first:border-l-0"
              >
                <div
                  className={`text-xs font-medium ${column.isToday ? 'text-accent' : 'text-ink'} truncate`}
                >
                  {column.label}
                </div>
                {column.sublabel && (
                  <div className="text-[10px] text-muted truncate">{column.sublabel}</div>
                )}
              </div>
            ))}
          </div>

          {hasAllDay && (
            <div className="flex border-b border-border bg-warm/30">
              <div className="w-14 shrink-0 px-2 py-1 text-[10px] text-muted">All day</div>
              {columns.map((column) => (
                <div
                  key={column.id}
                  className="flex-1 min-w-0 space-y-0.5 border-l border-border p-1"
                >
                  {(column.items ?? [])
                    .filter((item) => !isTimed(item))
                    .map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onItemClick?.(item)}
                        className={`block w-full truncate rounded border-l-2 px-1.5 py-0.5 text-left text-[10px] font-medium ${SOURCE_COLORS[item.source]}`}
                        title={item.title}
                      >
                        {item.title}
                      </button>
                    ))}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex">
          <div className="w-14 shrink-0">
            {Array.from({ length: DAY_HOURS }, (_, hour) => (
              <div key={hour} className="relative" style={{ height: HOUR_HEIGHT }}>
                <span className="absolute -top-1.5 right-2 text-[10px] text-muted">
                  {hour === 0 ? '' : formatHour(hour)}
                </span>
              </div>
            ))}
          </div>

          {columns.map((column) => {
            const nowTop = minutesFromMidnight(now, column.date) * (HOUR_HEIGHT / 60)
            return (
              <div
                key={column.id}
                className={`relative flex-1 border-l border-border ${column.onSlotClick ? 'cursor-pointer' : ''}`}
                onClick={(e) => {
                  if (!column.onSlotClick) return
                  if (e.target !== e.currentTarget && !(e.target as HTMLElement).dataset.slot)
                    return
                  const rect = e.currentTarget.getBoundingClientRect()
                  const relativeY = e.clientY - rect.top + e.currentTarget.scrollTop
                  const minutesFromTop = (relativeY / HOUR_HEIGHT) * 60
                  const hour = Math.floor(minutesFromTop / 60)
                  const minutes = Math.floor((minutesFromTop % 60) / 15) * 15
                  const clickTime = new Date(column.date)
                  clickTime.setHours(hour, minutes, 0, 0)
                  column.onSlotClick(clickTime)
                }}
              >
                {Array.from({ length: DAY_HOURS }, (_, hour) => (
                  <div
                    key={hour}
                    data-slot
                    className="border-b border-border/50"
                    style={{ height: HOUR_HEIGHT }}
                  />
                ))}

                {(column.busy ?? []).map((block) => {
                  const from = new Date(block.start)
                  const to = new Date(block.end)
                  const { top, height } = blockStyle(from, to, column.date)
                  return (
                    <div
                      key={`${column.id}-${block.start}`}
                      className="absolute left-1 right-1 rounded-md border border-border bg-warm px-2 py-0.5 text-[10px] text-muted"
                      style={{ top, height }}
                      title={`Busy · ${formatTime(from)} – ${formatTime(to)}`}
                    >
                      Busy
                    </div>
                  )
                })}

                {(column.items ?? []).filter(isTimed).map((item) => {
                  const from = new Date(item.startTime)
                  const to = new Date(item.endTime as string)
                  const { top, height } = blockStyle(from, to, column.date)
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation()
                        onItemClick?.(item)
                      }}
                      className={`absolute left-1 right-1 overflow-hidden rounded-md border-l-2 px-1.5 py-0.5 text-left text-[10px] leading-tight ${SOURCE_COLORS[item.source]}`}
                      style={{ top, height }}
                      title={`${item.title} · ${formatTime(from)} – ${formatTime(to)}`}
                    >
                      <span className="block truncate font-medium">{item.title}</span>
                    </button>
                  )
                })}

                {column.isToday && (
                  <div
                    className="pointer-events-none absolute left-0 right-0 border-t border-red-500"
                    style={{ top: nowTop }}
                  >
                    <span className="absolute -left-1 -top-1 h-2 w-2 rounded-full bg-red-500" />
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
