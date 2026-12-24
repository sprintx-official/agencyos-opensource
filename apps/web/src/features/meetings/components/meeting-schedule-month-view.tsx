import { Ban, ChevronLeft, ChevronRight, X } from 'lucide-react'
import type { MeetingScheduleExceptionInfo, MeetingScheduleInfo } from '../types'
import {
  getMonthDays,
  groupScheduleExceptionsByDate,
  shiftMonth,
  type MonthDayInfo,
} from './meeting-schedule-values'
import { usePolicy } from '@/shared/hooks/use-policy'

interface Props {
  month: string
  schedules: MeetingScheduleInfo[]
  exceptions: MeetingScheduleExceptionInfo[]
  selectedScheduleId: string | null
  canManageGlobalExceptions: boolean
  canManageSelectedSchedule: boolean
  onMonthChange: (month: string) => void
  onCreateGlobalException: (date: string) => void
  onDeleteGlobalException: (exception: MeetingScheduleExceptionInfo) => void
  onCreateScheduleException: (date: string, schedule: MeetingScheduleInfo) => void
  onDeleteScheduleException: (
    exception: MeetingScheduleExceptionInfo,
    schedule: MeetingScheduleInfo,
  ) => void
}

const weekdayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

function monthLabel(month: string): string {
  const [year, monthNumber] = month.split('-').map(Number)
  return new Date(Date.UTC(year, monthNumber - 1, 1)).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

function scheduleMatchesDay(schedule: MeetingScheduleInfo, day: MonthDayInfo): boolean {
  if (!schedule.isActive) return false
  if (day.date < schedule.startDate) return false
  if (schedule.endDate && day.date > schedule.endDate) return false
  return schedule.workingDays.includes(day.weekday)
}

export function MeetingScheduleMonthView({
  month,
  schedules,
  exceptions,
  selectedScheduleId,
  canManageGlobalExceptions,
  canManageSelectedSchedule,
  onMonthChange,
  onCreateGlobalException,
  onDeleteGlobalException,
  onCreateScheduleException,
  onDeleteScheduleException,
}: Props) {
  const rules = usePolicy()
  const days = getMonthDays(month, undefined, rules)
  const groupedExceptions = groupScheduleExceptionsByDate(exceptions)
  const selectedSchedule =
    schedules.find((schedule) => schedule.id === selectedScheduleId) ?? schedules[0] ?? null
  const leadingBlanks = days[0]?.weekday ?? 0

  return (
    <div className="bg-white border border-border rounded-xl overflow-hidden">
      <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-border">
        <div>
          <p className="text-xs text-muted uppercase tracking-wider font-medium">Calendar</p>
          <h3 className="text-lg font-semibold text-ink">{monthLabel(month)}</h3>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onMonthChange(shiftMonth(month, -1))}
            className="p-2 rounded-lg border border-border text-muted hover:text-ink hover:bg-warm transition-colors"
            title="Previous month"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onMonthChange(shiftMonth(month, 1))}
            className="p-2 rounded-lg border border-border text-muted hover:text-ink hover:bg-warm transition-colors"
            title="Next month"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 border-b border-border bg-surface">
        {weekdayLabels.map((label) => (
          <div
            key={label}
            className="px-2 py-2 text-center text-[11px] font-semibold uppercase tracking-wider text-muted"
          >
            {label}
          </div>
        ))}
      </div>

      <div className="overflow-x-auto">
        <div className="grid min-w-[760px] grid-cols-7 bg-border gap-px">
          {Array.from({ length: leadingBlanks }, (_, index) => (
            <div key={`blank-${index}`} className="min-h-28 bg-surface" />
          ))}

          {days.map((day) => {
            const dayExceptions = groupedExceptions[day.date] ?? { global: [], schedule: [] }
            const globalException = dayExceptions.global[0]
            const selectedScheduleException = selectedSchedule
              ? dayExceptions.schedule.find(
                  (exception) => exception.scheduleId === selectedSchedule.id,
                )
              : null
            const scheduled = schedules.filter((schedule) => {
              if (!scheduleMatchesDay(schedule, day)) return false
              if (dayExceptions.global.length > 0) return false
              return !dayExceptions.schedule.some(
                (exception) => exception.scheduleId === schedule.id,
              )
            })

            return (
              <div
                key={day.date}
                className={`min-h-28 bg-white p-2 flex flex-col gap-1 ${
                  day.isWeekend ? 'bg-surface/80' : ''
                } ${day.isToday ? 'ring-1 ring-inset ring-ink/25' : ''}`}
              >
                <div className="flex items-start justify-between gap-1">
                  <span
                    className={`h-6 w-6 rounded-full flex items-center justify-center text-xs font-semibold ${
                      day.isToday ? 'bg-ink text-surface' : 'text-ink'
                    }`}
                  >
                    {day.dayOfMonth}
                  </span>
                  <div className="flex items-center gap-1">
                    {canManageGlobalExceptions && !globalException && (
                      <button
                        data-manage="meetings"
                        type="button"
                        onClick={() => onCreateGlobalException(day.date)}
                        className="p-1 rounded text-muted hover:text-ink hover:bg-warm transition-colors"
                        title="Mark global no-meeting day"
                      >
                        <Ban className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {globalException && canManageGlobalExceptions && (
                      <button
                        data-manage="meetings"
                        type="button"
                        onClick={() => onDeleteGlobalException(globalException)}
                        className="p-1 rounded text-tag-red-text hover:text-red-700 hover:bg-tag-red transition-colors"
                        title="Clear global no-meeting day"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {globalException && (
                  <div className="rounded-md bg-tag-red px-2 py-1 text-[11px] font-medium text-tag-red-text line-clamp-2">
                    {globalException.reason}
                  </div>
                )}

                {!globalException && selectedSchedule && canManageSelectedSchedule && (
                  <div>
                    {selectedScheduleException ? (
                      <button
                        data-manage="meetings"
                        type="button"
                        onClick={() =>
                          onDeleteScheduleException(selectedScheduleException, selectedSchedule)
                        }
                        className="w-full flex items-center justify-between gap-1 rounded-md bg-tag-amber px-2 py-1 text-[11px] font-medium text-tag-amber-text hover:bg-amber-100 transition-colors"
                        title="Clear schedule no-meeting day"
                      >
                        <span className="truncate">{selectedScheduleException.reason}</span>
                        <X className="w-3 h-3 shrink-0" />
                      </button>
                    ) : scheduleMatchesDay(selectedSchedule, day) ? (
                      <button
                        data-manage="meetings"
                        type="button"
                        onClick={() => onCreateScheduleException(day.date, selectedSchedule)}
                        className="w-full flex items-center gap-1 rounded-md border border-dashed border-border px-2 py-1 text-[11px] text-muted hover:text-ink hover:bg-warm transition-colors"
                        title="Mark schedule no-meeting day"
                      >
                        <Ban className="w-3 h-3 shrink-0" />
                        <span className="truncate">No meeting</span>
                      </button>
                    ) : null}
                  </div>
                )}

                <div className="mt-auto space-y-1">
                  {scheduled.slice(0, 3).map((schedule) => (
                    <div
                      key={schedule.id}
                      className={`rounded-md px-2 py-1 text-[11px] leading-snug ${
                        schedule.id === selectedSchedule?.id
                          ? 'bg-ink text-surface'
                          : 'bg-warm text-ink/70'
                      }`}
                      title={schedule.title}
                    >
                      <span className="font-medium">{schedule.startTimeLocal}</span>{' '}
                      <span className="line-clamp-1">
                        {schedule.sessionLabel || schedule.title}
                      </span>
                    </div>
                  ))}
                  {scheduled.length > 3 && (
                    <p className="text-[10px] text-muted px-1">+{scheduled.length - 3}</p>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
