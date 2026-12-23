import type { CalendarItem } from '../types'
import { SOURCE_DOT_COLORS } from '../types'
import { isSameDay, isToday } from '../utils'

function getMonthGrid(year: number, month: number): Date[][] {
  const firstDay = new Date(year, month, 1)
  const startOffset = firstDay.getDay() === 0 ? 6 : firstDay.getDay() - 1
  const start = new Date(firstDay)
  start.setDate(start.getDate() - startOffset)

  const weeks: Date[][] = []
  const current = new Date(start)
  for (let w = 0; w < 6; w++) {
    const week: Date[] = []
    for (let d = 0; d < 7; d++) {
      week.push(new Date(current))
      current.setDate(current.getDate() + 1)
    }
    weeks.push(week)
  }
  return weeks
}

interface MonthViewProps {
  currentDate: Date
  items: CalendarItem[]
  onItemClick: (item: CalendarItem) => void
  onContextMenu: (e: React.MouseEvent, item: CalendarItem) => void
  onDayClick: (date: Date) => void
}

const MAX_VISIBLE = 3

export function MonthView({
  currentDate,
  items,
  onItemClick,
  onContextMenu,
  onDayClick,
}: MonthViewProps) {
  const weeks = getMonthGrid(currentDate.getFullYear(), currentDate.getMonth())
  const currentMonth = currentDate.getMonth()

  return (
    <div className="bg-surface border border-border rounded-xl flex flex-col flex-1 min-h-0">
      <div className="grid grid-cols-7 border-b border-border">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
          <div key={d} className="text-center py-2 text-xs text-muted uppercase font-medium">
            {d}
          </div>
        ))}
      </div>

      <div className="flex-1 grid grid-rows-6">
        {weeks.map((week, wi) => (
          <div key={wi} className="grid grid-cols-7 border-b border-border last:border-b-0">
            {week.map((day) => {
              const isCurrentMonth = day.getMonth() === currentMonth
              const dayItems = items.filter((i) => isSameDay(new Date(i.startTime), day))
              const visible = dayItems.slice(0, MAX_VISIBLE)
              const overflow = dayItems.length - MAX_VISIBLE

              return (
                <div
                  key={day.toISOString()}
                  className={`border-r border-border last:border-r-0 p-1 min-h-[80px] cursor-pointer hover:bg-warm/50 transition-colors ${!isCurrentMonth ? 'opacity-40' : ''}`}
                  onClick={() => onDayClick(day)}
                >
                  <div
                    className={`text-xs font-medium mb-0.5 ${isToday(day) ? 'w-6 h-6 rounded-full bg-accent text-surface flex items-center justify-center' : 'text-ink pl-1'}`}
                  >
                    {day.getDate()}
                  </div>
                  <div className="space-y-0.5">
                    {visible.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onContextMenu={(e) => {
                          e.preventDefault()
                          e.stopPropagation()
                          onContextMenu(e, item)
                        }}
                        onClick={(e) => {
                          e.stopPropagation()
                          onItemClick(item)
                        }}
                        className={`w-full text-left flex items-center gap-1 px-1 py-0.5 rounded text-[10px] hover:bg-warm transition-colors ${item.isCompleted ? 'opacity-40' : ''}`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${SOURCE_DOT_COLORS[item.source]}`}
                        />
                        <span className="truncate">{item.title}</span>
                      </button>
                    ))}
                    {overflow > 0 && (
                      <div className="text-[10px] text-muted pl-1">+{overflow} more</div>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}
