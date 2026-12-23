import { useState } from 'react'
import { useMyCalendarDay, useUserAvailability } from '../../api/chat-calendar'
import { useAuthStore } from '@/shared/lib/auth'
import type { CalendarItem } from '@agencyos/types'
import type { ChatUser } from '@/shared/lib/chat-store'
import { CalendarDayGrid } from './calendar-day-grid'
import { CalendarRangeNav } from './calendar-range-nav'
import { ProjectCalendarWeek } from './project-calendar-week'
import {
  CalendarCreateDialog,
  type CalendarCreateSlot,
} from '@/features/calendar/components/calendar-create-dialog'
import { CalendarItemDetail } from '@/features/calendar/components/calendar-item-detail'

interface ChatCalendarTabProps {
  projectId?: string
  dmUser?: ChatUser | null
}

function dayBounds(date: Date) {
  const start = new Date(date)
  start.setHours(0, 0, 0, 0)
  const end = new Date(start)
  end.setDate(end.getDate() + 1)
  return { start, end }
}

export function ChatCalendarTab({ projectId, dmUser }: ChatCalendarTabProps) {
  const [selectedItem, setSelectedItem] = useState<CalendarItem | null>(null)

  return (
    <>
      {projectId ? (
        <ProjectCalendarWeek projectId={projectId} onItemClick={setSelectedItem} />
      ) : dmUser ? (
        <DmAvailabilityDay dmUser={dmUser} onItemClick={setSelectedItem} />
      ) : null}
      <CalendarItemDetail
        item={selectedItem}
        canWrite={false}
        isJoining={false}
        onClose={() => setSelectedItem(null)}
      />
    </>
  )
}

function DmAvailabilityDay({
  dmUser,
  onItemClick,
}: {
  dmUser: ChatUser
  onItemClick: (item: CalendarItem) => void
}) {
  const me = useAuthStore((s) => s.user)
  const [date, setDate] = useState(() => new Date())
  const [createSlot, setCreateSlot] = useState<CalendarCreateSlot | null>(null)
  const { start, end } = dayBounds(date)

  const mine = useMyCalendarDay(start, end)
  const theirs = useUserAvailability(dmUser.id, start, end)

  function shiftDay(days: number) {
    setDate((current) => {
      const next = new Date(current)
      next.setDate(next.getDate() + days)
      return next
    })
  }

  const isToday = new Date().toDateString() === date.toDateString()

  return (
    <div className="flex flex-1 min-h-0 flex-col px-5 pb-3">
      <CalendarRangeNav
        label={date.toLocaleDateString('en-US', {
          weekday: 'long',
          month: 'long',
          day: 'numeric',
          year: 'numeric',
        })}
        loading={mine.isLoading || theirs.isLoading}
        showReset={!isToday}
        resetLabel="Today"
        onPrevious={() => shiftDay(-1)}
        onNext={() => shiftDay(1)}
        onReset={() => setDate(new Date())}
      />

      <CalendarDayGrid
        onItemClick={onItemClick}
        columns={[
          {
            id: me?.id ?? 'me',
            label: 'You',
            date,
            isToday,
            items: mine.data ?? [],
            onSlotClick: (time) =>
              setCreateSlot({
                startTime: time.toISOString(),
                attendees: [{ userId: dmUser.id, name: `${dmUser.firstName} ${dmUser.lastName}` }],
              }),
          },
          {
            id: dmUser.id,
            label: `${dmUser.firstName} ${dmUser.lastName}`,
            sublabel: 'Busy times only',
            date,
            isToday,
            busy: theirs.data?.[dmUser.id] ?? [],
          },
        ]}
      />

      {createSlot && <CalendarCreateDialog slot={createSlot} onClose={() => setCreateSlot(null)} />}
    </div>
  )
}
