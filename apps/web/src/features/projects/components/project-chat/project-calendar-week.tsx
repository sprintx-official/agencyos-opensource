import { useMemo, useState } from 'react'
import type { CalendarItem } from '@agencyos/types'
import { useProjectCalendarWeek } from '../../api/chat-calendar'
import { CalendarDayGrid, type CalendarGridColumn } from './calendar-day-grid'
import { CalendarRangeNav } from './calendar-range-nav'
import {
  CalendarCreateDialog,
  type CalendarCreateSlot,
} from '@/features/calendar/components/calendar-create-dialog'

function weekStart(date: Date) {
  const start = new Date(date)
  start.setHours(0, 0, 0, 0)
  start.setDate(start.getDate() - start.getDay())
  return start
}

function sameDay(a: Date, b: Date) {
  return a.toDateString() === b.toDateString()
}

export function ProjectCalendarWeek({
  projectId,
  onItemClick,
}: {
  projectId: string
  onItemClick?: (item: CalendarItem) => void
}) {
  const [anchor, setAnchor] = useState(() => new Date())
  const [createSlot, setCreateSlot] = useState<CalendarCreateSlot | null>(null)

  const start = useMemo(() => weekStart(anchor), [anchor])
  const end = useMemo(() => {
    const value = new Date(start)
    value.setDate(value.getDate() + 7)
    return value
  }, [start])

  const { data: items = [], isLoading } = useProjectCalendarWeek(projectId, start, end)

  const columns: CalendarGridColumn[] = useMemo(() => {
    const today = new Date()
    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(start)
      date.setDate(date.getDate() + index)
      return {
        id: date.toISOString(),
        label: date.toLocaleDateString('en-US', { weekday: 'short' }),
        sublabel: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        date,
        isToday: sameDay(date, today),
        items: items.filter((item) => sameDay(new Date(item.startTime), date)),
        onSlotClick: (time: Date) => setCreateSlot({ startTime: time.toISOString(), projectId }),
      }
    })
  }, [items, start, projectId])

  function shiftWeek(weeks: number) {
    setAnchor((current) => {
      const next = new Date(current)
      next.setDate(next.getDate() + weeks * 7)
      return next
    })
  }

  const rangeLabel = `${start.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })} – ${new Date(
    end.getTime() - 1,
  ).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}`

  return (
    <div className="flex flex-1 min-h-0 flex-col px-5 pb-4">
      <CalendarRangeNav
        label={rangeLabel}
        loading={isLoading}
        showReset={!sameDay(weekStart(new Date()), start)}
        resetLabel="This week"
        onPrevious={() => shiftWeek(-1)}
        onNext={() => shiftWeek(1)}
        onReset={() => setAnchor(new Date())}
      />
      <CalendarDayGrid columns={columns} onItemClick={onItemClick} />

      {createSlot && <CalendarCreateDialog slot={createSlot} onClose={() => setCreateSlot(null)} />}
    </div>
  )
}
