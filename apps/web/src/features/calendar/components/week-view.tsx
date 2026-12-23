import { useEffect, useRef, useState } from 'react'
import type { CalendarItem } from '../types'
import { SOURCE_COLORS } from '../types'
import { isSameDay, isToday } from '../utils'

const HOUR_HEIGHT = 60
const START_HOUR = 0
const END_HOUR = 24
const HOUR_COUNT = END_HOUR - START_HOUR
const GRID_HEIGHT = HOUR_COUNT * HOUR_HEIGHT
const FALLBACK_SCROLL_HOUR = 7
const NOW_COLOR = '#E5484D'
const NOW_TICK_MS = 30_000

function hourOffset(date: Date): number {
  return (date.getHours() + date.getMinutes() / 60 - START_HOUR) * HOUR_HEIGHT
}

function formatHour(hour: number): string {
  if (hour === 0) return '12 AM'
  if (hour < 12) return `${hour} AM`
  if (hour === 12) return '12 PM'
  return `${hour - 12} PM`
}

interface WeekViewProps {
  weekDays: Date[]
  items: CalendarItem[]
  onItemClick: (item: CalendarItem) => void
  onContextMenu: (e: React.MouseEvent, item: CalendarItem) => void
  onEmptySlotContextMenu: (e: React.MouseEvent, time: Date) => void
  onEmptySlotClick?: (time: Date) => void
}

export function WeekView({
  weekDays,
  items,
  onItemClick,
  onContextMenu,
  onEmptySlotContextMenu,
  onEmptySlotClick,
}: WeekViewProps) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), NOW_TICK_MS)
    return () => clearInterval(id)
  }, [])

  const weekKey = weekDays[0]?.toDateString() ?? ''
  const hasToday = weekDays.some(isToday)

  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const target = hasToday
      ? hourOffset(new Date())
      : (FALLBACK_SCROLL_HOUR - START_HOUR) * HOUR_HEIGHT
    el.scrollTop = Math.max(0, target - el.clientHeight / 3)
  }, [weekKey, hasToday])

  const nowTop = hourOffset(now)
  const showNowLine = hasToday && nowTop >= 0 && nowTop <= GRID_HEIGHT

  const allDayItems = items.filter((i) => i.isAllDay || !i.endTime)
  const timedItems = items.filter((i) => !i.isAllDay && i.endTime)

  return (
    <div className="bg-surface border border-border rounded-xl flex flex-col flex-1 min-h-0 overflow-hidden">
      <div ref={scrollRef} className="flex-1 min-h-0 overflow-auto">
        <div className="min-w-[700px]">
          <div className="sticky top-0 z-20 bg-surface">
            <div className="flex border-b border-border">
              <div className="w-16 flex-shrink-0" />
              {weekDays.map((day) => (
                <div
                  key={day.toISOString()}
                  className="flex-1 text-center py-3 border-l border-border"
                >
                  <div className="text-xs text-muted uppercase">
                    {day.toLocaleDateString('en-US', { weekday: 'short' })}
                  </div>
                  <div
                    className={`text-lg font-medium mt-0.5 ${isToday(day) ? 'w-8 h-8 rounded-full bg-accent text-surface flex items-center justify-center mx-auto' : 'text-ink'}`}
                  >
                    {day.getDate()}
                  </div>
                </div>
              ))}
            </div>

            {allDayItems.length > 0 && (
              <div className="flex border-b border-border">
                <div className="w-16 flex-shrink-0 text-xs text-muted text-right pr-3 py-1">
                  All day
                </div>
                {weekDays.map((day) => {
                  const dayAllDay = allDayItems.filter((i) => isSameDay(new Date(i.startTime), day))
                  return (
                    <div
                      key={day.toISOString()}
                      className="flex-1 min-w-0 border-l border-border p-1 space-y-0.5"
                    >
                      {dayAllDay.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => onItemClick(item)}
                          onContextMenu={(e) => {
                            e.preventDefault()
                            onContextMenu(e, item)
                          }}
                          className={`w-full text-left rounded px-1.5 py-0.5 text-[10px] font-medium truncate border-l-2 ${SOURCE_COLORS[item.source]} ${item.isCompleted ? 'opacity-40' : ''}`}
                        >
                          {item.title}
                        </button>
                      ))}
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          <div className="flex items-start relative">
            <div className="w-16 flex-shrink-0" style={{ height: GRID_HEIGHT }}>
              {Array.from({ length: HOUR_COUNT }, (_, i) => (
                <div
                  key={i}
                  className="text-xs text-muted text-right pr-3 pt-0.5"
                  style={{ height: HOUR_HEIGHT }}
                >
                  {formatHour(START_HOUR + i)}
                </div>
              ))}
            </div>
            {weekDays.map((day) => {
              const dayTimed = timedItems.filter((i) => isSameDay(new Date(i.startTime), day))
              return (
                <div
                  key={day.toISOString()}
                  className={`flex-1 min-w-0 relative border-l border-border ${isToday(day) ? 'bg-blue-50/30' : ''} ${onEmptySlotClick ? 'cursor-pointer' : ''}`}
                  style={{ height: GRID_HEIGHT }}
                  onContextMenu={(e) => {
                    if (e.target === e.currentTarget || (e.target as HTMLElement).dataset.slot) {
                      e.preventDefault()
                      const rect = e.currentTarget.getBoundingClientRect()
                      const relativeY = e.clientY - rect.top + e.currentTarget.scrollTop
                      const hour = START_HOUR + Math.floor(relativeY / HOUR_HEIGHT)
                      const minutes =
                        Math.floor((((relativeY % HOUR_HEIGHT) / HOUR_HEIGHT) * 60) / 15) * 15
                      const clickTime = new Date(day)
                      clickTime.setHours(hour, minutes, 0, 0)
                      onEmptySlotContextMenu(e, clickTime)
                    }
                  }}
                  onClick={(e) => {
                    if (!onEmptySlotClick) return
                    if (e.target !== e.currentTarget && !(e.target as HTMLElement).dataset.slot) {
                      return
                    }
                    const rect = e.currentTarget.getBoundingClientRect()
                    const relativeY = e.clientY - rect.top + e.currentTarget.scrollTop
                    const hour = START_HOUR + Math.floor(relativeY / HOUR_HEIGHT)
                    const minutes =
                      Math.floor((((relativeY % HOUR_HEIGHT) / HOUR_HEIGHT) * 60) / 15) * 15
                    const clickTime = new Date(day)
                    clickTime.setHours(hour, minutes, 0, 0)
                    onEmptySlotClick(clickTime)
                  }}
                >
                  {Array.from({ length: HOUR_COUNT }, (_, i) => (
                    <div
                      key={i}
                      data-slot
                      className="border-b border-border/50"
                      style={{ height: HOUR_HEIGHT }}
                    />
                  ))}
                  {dayTimed.map((item) => {
                    const start = new Date(item.startTime)
                    const end = new Date(item.endTime!)
                    const startHour = start.getHours() + start.getMinutes() / 60
                    const endHour = end.getHours() + end.getMinutes() / 60
                    const clampedStart = Math.max(startHour, START_HOUR)
                    const clampedEnd = Math.min(endHour, END_HOUR)
                    const top = (clampedStart - START_HOUR) * HOUR_HEIGHT
                    const height = Math.max((clampedEnd - clampedStart) * HOUR_HEIGHT, 24)

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onItemClick(item)}
                        onContextMenu={(e) => {
                          e.preventDefault()
                          e.stopPropagation()
                          onContextMenu(e, item)
                        }}
                        className={`absolute left-1 right-1 rounded-md border-l-4 px-2 py-1 text-xs overflow-hidden cursor-pointer text-left ${SOURCE_COLORS[item.source]} ${item.isCompleted ? 'opacity-40' : ''}`}
                        style={{ top, height, minHeight: 24 }}
                      >
                        <div className="font-medium truncate">{item.title}</div>
                        {height >= 40 && (
                          <div className="text-[10px] opacity-70">
                            {start.toLocaleTimeString('en-US', {
                              hour: 'numeric',
                              minute: '2-digit',
                            })}
                          </div>
                        )}
                      </button>
                    )
                  })}
                </div>
              )
            })}

            {showNowLine && (
              <div
                className="absolute left-0 right-0 z-10 flex items-center pointer-events-none -translate-y-1/2"
                style={{ top: nowTop }}
              >
                <div className="w-16 flex-shrink-0 flex justify-end pr-1.5">
                  <span
                    className="rounded-full px-1.5 py-0.5 text-[10px] font-semibold text-white leading-none"
                    style={{ backgroundColor: NOW_COLOR }}
                  >
                    {now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
                  </span>
                </div>
                <div
                  className="h-2 w-2 flex-shrink-0 rounded-full -mr-1"
                  style={{ backgroundColor: NOW_COLOR }}
                />
                <div
                  className="flex-1 rounded-full"
                  style={{ height: 2, backgroundColor: NOW_COLOR }}
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
