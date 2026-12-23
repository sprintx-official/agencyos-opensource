import { ChevronLeft, ChevronRight } from 'lucide-react'
import { getMonday } from '@/shared/lib/utils'
import { formatWeekRange, shiftWeek } from '../lib/week'

export function WeekPicker({
  weekStart,
  onChange,
}: {
  weekStart: string
  onChange: (weekStart: string) => void
}) {
  const thisWeek = getMonday(new Date())
  const isThisWeek = weekStart === thisWeek

  return (
    <div className="inline-flex items-center bg-white border border-border rounded-lg overflow-hidden">
      <button
        type="button"
        aria-label="Previous week"
        onClick={() => onChange(shiftWeek(weekStart, -1))}
        className="h-8 w-8 grid place-items-center text-muted hover:bg-warm hover:text-ink transition-colors cursor-pointer"
      >
        <ChevronLeft size={16} />
      </button>
      <button
        type="button"
        title="Jump to this week"
        onClick={() => onChange(thisWeek)}
        className="h-8 px-3 text-xs font-medium text-ink tabular-nums text-center border-x border-border hover:bg-warm transition-colors min-w-36 cursor-pointer"
      >
        {isThisWeek ? 'This week' : formatWeekRange(weekStart)}
      </button>
      <button
        type="button"
        aria-label="Next week"
        onClick={() => onChange(shiftWeek(weekStart, 1))}
        className="h-8 w-8 grid place-items-center text-muted hover:bg-warm hover:text-ink transition-colors cursor-pointer"
      >
        <ChevronRight size={16} />
      </button>
    </div>
  )
}
