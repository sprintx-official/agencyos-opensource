import { Modal } from '@/shared/components/modal'
import { useState } from 'react'
import { UserAvatar } from '@/shared/components/user-avatar'
import { useAuthStore } from '@/shared/lib/auth'
import { ShiftPill } from '@/features/team/components/shift-pill'
import type { TeamMonthlyDayState, TeamMonthlyUser } from '../types'
import { MarkLeaveModal } from './mark-leave-modal'
import { MonthlyCalendarDay } from './monthly-calendar-day'
import { dayTone, monthLabel } from './monthly-attendance-helpers'
import { MonthlySummary } from './monthly-summary'

interface MonthlyPersonModalProps {
  user: TeamMonthlyUser
  month: string
  onClose: () => void
}

const LEGEND: { state: TeamMonthlyDayState; label: string }[] = [
  { state: 'ON_TIME', label: 'On time' },
  { state: 'LATE', label: 'Late' },
  { state: 'LEAVE', label: 'Leave' },
  { state: 'ABSENT', label: 'Absent' },
  { state: 'MISSED_CHECKOUT', label: 'Missed checkout' },
  { state: 'OFF_DAY', label: 'Off day' },
  { state: 'SCHEDULED', label: 'Scheduled' },
]

function monthGrid(month: string): Date[] {
  const [year, monthNumber] = month.split('-').map(Number)
  const firstDay = new Date(year, monthNumber - 1, 1)
  const startOffset = firstDay.getDay() === 0 ? 6 : firstDay.getDay() - 1
  const start = new Date(firstDay)
  start.setDate(start.getDate() - startOffset)
  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(start)
    date.setDate(start.getDate() + index)
    return date
  })
}

function dateKey(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function MonthlyPersonModal({ user, month, onClose }: MonthlyPersonModalProps) {
  return (
    <>
      <Modal
        open
        onClose={onClose}
        unstyled
        ariaLabel={`${user.user.firstName} ${user.user.lastName} monthly attendance`}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-3 sm:p-4"
      >
        <div
          className="flex max-h-[90vh] w-full max-w-5xl flex-col rounded-xl border border-border bg-white shadow-xl"
          onClick={(event) => event.stopPropagation()}
        >
          <div className="flex items-center gap-3 border-b border-border px-4 py-3.5 sm:px-5 sm:py-4">
            <UserAvatar
              name={`${user.user.firstName} ${user.user.lastName}`}
              src={user.user.avatarUrl}
              userId={user.user.id}
              size="md"
            />
            <div className="min-w-0 flex-1">
              <h3
                className="truncate text-lg leading-tight text-ink"
                style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
              >
                {user.user.firstName} {user.user.lastName}
              </h3>
              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted">
                <span>
                  {monthLabel(month)} · {user.user.role}
                </span>
                {user.user.shift && <ShiftPill shift={user.user.shift} nameOnly />}
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="cursor-pointer rounded px-2 py-1 text-lg leading-none text-muted hover:bg-warm hover:text-ink"
            >
              ×
            </button>
          </div>

          <div className="overflow-y-auto px-4 py-4 sm:px-5">
            <MonthlyPersonAttendance user={user} month={month} />
          </div>
        </div>
      </Modal>
    </>
  )
}

export function MonthlyPersonAttendance({
  user,
  month,
}: Pick<MonthlyPersonModalProps, 'user' | 'month'>) {
  const role = useAuthStore((state) => state.user?.role)
  const isHr = role === 'HR' || role === 'OWNER'
  const [leaveDate, setLeaveDate] = useState<string | null>(null)
  const grid = monthGrid(month)

  const days = new Map(user.heatmap.map((day) => [day.date, day]))
  return (
    <>
      <MonthlySummary summary={user.summary} totals={user.totals} />

      <div className="mt-5 overflow-x-auto pb-1">
        <div className="min-w-[560px]">
          <div className="mb-1 grid grid-cols-7">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((label) => (
              <div
                key={label}
                className="py-1 text-center text-[10px] font-medium uppercase text-muted"
              >
                {label}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {grid.map((date) => {
              const key = dateKey(date)
              const day = days.get(key)
              if (!day) {
                return (
                  <div
                    key={key}
                    className="flex min-h-18 items-center justify-center rounded-md border border-border bg-surface text-xs text-muted opacity-30"
                  >
                    {date.getDate()}
                  </div>
                )
              }
              return (
                <MonthlyCalendarDay
                  key={key}
                  day={day}
                  dayNumber={date.getDate()}
                  onContextMenu={
                    isHr
                      ? (event) => {
                          event.preventDefault()
                          setLeaveDate(key)
                        }
                      : undefined
                  }
                />
              )
            })}
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] text-muted">
        {LEGEND.map((item) => (
          <div key={item.state} className="flex items-center gap-1.5">
            <span className={`inline-block h-3 w-3 rounded-sm ${dayTone(item.state)}`} />
            {item.label}
          </div>
        ))}
      </div>
      {isHr && <p className="mt-3 text-[10px] text-muted">Right-click a day to manage leave.</p>}
      {leaveDate && (
        <MarkLeaveModal
          userId={user.user.id}
          userName={`${user.user.firstName} ${user.user.lastName}`}
          date={leaveDate}
          onClose={() => setLeaveDate(null)}
        />
      )}
    </>
  )
}
