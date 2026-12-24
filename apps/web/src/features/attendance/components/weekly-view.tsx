import { useState } from 'react'
import { UserAvatar } from '@/shared/components/user-avatar'
import { useAuthStore } from '@/shared/lib/auth'
import { useTeamWeekly } from '../api'
import { MarkLeaveModal } from './mark-leave-modal'
import { AddAttendanceModal } from './add-attendance-modal'
import { todayLocalStr } from './date-helpers'
import { ShiftPill } from '@/features/team/components/shift-pill'
import { usePolicy } from '@/shared/hooks/use-policy'
import { isoWeekdayOf } from '@agencyos/validation'

function fmtHours(ms: number | undefined | null): string {
  if (ms == null) return '—'
  return (ms / 3_600_000).toFixed(1)
}

function formatRange(weekStart: string, lastDay: string): string {
  const start = new Date(weekStart + 'T00:00:00.000Z')
  const end = new Date(lastDay + 'T00:00:00.000Z')
  const startMonth = start.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' })
  const endMonth = end.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' })
  return `${startMonth} ${start.getUTCDate()} – ${endMonth} ${end.getUTCDate()}, ${end.getUTCFullYear()}`
}

function formatDayHeader(dateStr: string, workingDays: number[]) {
  const d = new Date(dateStr + 'T00:00:00.000Z')
  const dow = d.getUTCDay()
  const weekday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][dow]
  return {
    label: `${weekday} ${d.getUTCMonth() + 1}/${d.getUTCDate()}`,
    isWeekend: !workingDays.includes(dow || 7),
  }
}

export function WeeklyView({
  weekStart,
  onPrev,
  onNext,
}: {
  weekStart: string
  onPrev: () => void
  onNext: () => void
}) {
  const { workingDays } = usePolicy()
  const role = useAuthStore((s) => s.user?.role)
  const isHr = role === 'HR' || role === 'OWNER'
  const { data, isLoading } = useTeamWeekly(weekStart)
  const [leaveOpen, setLeaveOpen] = useState<{
    userId: string
    userName: string
    date: string
  } | null>(null)
  const [addOpen, setAddOpen] = useState(false)

  const dayDates = data?.users[0]?.days.map((d) => d.date) ?? []
  const rangeLabel = dayDates.length === 7 ? formatRange(dayDates[0], dayDates[6]) : 'Loading…'

  return (
    <>
      <div className="bg-white border border-border rounded-lg overflow-hidden flex flex-col">
        <div className="flex items-center justify-between px-5 py-3 border-b border-border bg-surface shrink-0">
          <h2 className="text-sm font-medium text-ink">Weekly attendance</h2>
          <div className="flex items-center gap-3">
            {isHr && (
              <button
                data-manage="teamAttendance"
                type="button"
                onClick={() => setAddOpen(true)}
                className="rounded-full bg-accent px-3 py-1 text-xs font-medium text-surface hover:bg-ink cursor-pointer"
              >
                + Add attendance
              </button>
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onPrev}
                className="text-muted hover:text-ink text-xs px-2 py-1 rounded hover:bg-warm cursor-pointer"
              >
                &larr; Prev
              </button>
              <span className="text-xs text-muted min-w-40 text-center">{rangeLabel}</span>
              <button
                type="button"
                onClick={onNext}
                className="text-muted hover:text-ink text-xs px-2 py-1 rounded hover:bg-warm cursor-pointer"
              >
                Next &rarr;
              </button>
            </div>
          </div>
        </div>

        {isLoading || !data ? (
          <div className="p-8 flex items-center justify-center">
            <div className="w-5 h-5 border-2 border-ink/20 border-t-ink rounded-full animate-spin" />
          </div>
        ) : (
          <div className="overflow-y-auto overflow-x-auto max-h-[calc(100vh-300px)]">
            <table className="w-full text-sm">
              <thead className="sticky top-0 z-10 bg-surface">
                <tr className="border-b border-border text-left">
                  <th className="py-2 px-4 font-medium text-muted">User</th>
                  <th className="py-2 px-4 font-medium text-muted">Shift</th>
                  {dayDates.map((d) => {
                    const { label, isWeekend } = formatDayHeader(d, workingDays)
                    return (
                      <th
                        key={d}
                        className={`py-2 px-3 font-medium text-muted text-right tabular-nums ${
                          isWeekend ? 'bg-surface/50' : ''
                        }`}
                      >
                        {label}
                      </th>
                    )
                  })}
                  <th className="py-2 px-4 font-medium text-muted text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {data.users.map(({ user, days, totals }) => (
                  <tr
                    key={user.id}
                    className="border-b border-border last:border-b-0 hover:bg-surface"
                  >
                    <td className="py-2 px-4">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <UserAvatar
                          name={`${user.firstName} ${user.lastName}`}
                          src={user.avatarUrl}
                          userId={user.id}
                          size="md"
                        />
                        <div className="min-w-0">
                          <div className="font-medium text-ink truncate">
                            {user.firstName} {user.lastName}
                          </div>
                          <div className="text-[11px] text-muted uppercase tracking-wide">
                            {user.role}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-2 px-4">
                      <ShiftPill shift={user.shift} nameOnly />
                    </td>
                    {days.map((d) => {
                      const isWeekend = !workingDays.includes(isoWeekdayOf(d.date))
                      const isLeave = d.status === 'ON_LEAVE' || d.leaveReason != null
                      const officeH = fmtHours(d.officeMs)
                      const remoteH = fmtHours(d.remoteMs)
                      const titleParts: string[] = []
                      if (isLeave) titleParts.push('On leave')
                      if (d.officeMs > 0) titleParts.push(`${officeH}h office`)
                      if (d.remoteMs > 0) titleParts.push(`${remoteH}h remote`)
                      const title = titleParts.length ? titleParts.join(' · ') : 'No hours'
                      return (
                        <td
                          key={d.date}
                          title={title}
                          onContextMenu={(e) => {
                            if (!isHr) return
                            e.preventDefault()
                            setLeaveOpen({
                              userId: user.id,
                              userName: `${user.firstName} ${user.lastName}`,
                              date: d.date,
                            })
                          }}
                          className={`py-2 px-3 text-right tabular-nums ${
                            isWeekend ? 'bg-surface/50' : ''
                          } ${d.netMs > 0 ? 'text-ink' : 'text-muted'} ${
                            isHr ? 'cursor-context-menu' : ''
                          }`}
                        >
                          {isLeave ? (
                            <span className="inline-flex items-center rounded-full bg-tag-amber/40 px-2 py-0.5 text-[10px] font-medium text-tag-amber-text tabular-nums">
                              Leave
                            </span>
                          ) : (
                            fmtHours(d.netMs)
                          )}
                        </td>
                      )
                    })}
                    <td className="py-2 px-4 text-right tabular-nums font-semibold text-ink">
                      {fmtHours(totals.netMs)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {leaveOpen && (
        <MarkLeaveModal
          userId={leaveOpen.userId}
          userName={leaveOpen.userName}
          date={leaveOpen.date}
          onClose={() => setLeaveOpen(null)}
        />
      )}
      {addOpen && (
        <AddAttendanceModal
          defaultDate={todayLocalStr()}
          roster={data?.users.map((u) => u.user) ?? []}
          onClose={() => setAddOpen(false)}
        />
      )}
    </>
  )
}
