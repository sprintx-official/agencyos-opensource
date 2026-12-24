import { useState } from 'react'
import { MonthlyExportActions } from './monthly-export-actions'
import { UserAvatar } from '@/shared/components/user-avatar'
import { useAuthStore } from '@/shared/lib/auth'
import { useTeamMonthly } from '../api'
import { AddAttendanceModal } from './add-attendance-modal'
import { todayLocalStr } from './date-helpers'
import { ShiftPill } from '@/features/team/components/shift-pill'
import type { TeamMonthlyUser } from '../types'
import { MonthlyPersonModal } from './monthly-person-modal'
function fmtHours(ms: number | undefined | null): string {
  if (ms == null) return '—'
  return (ms / 3_600_000).toFixed(1)
}

function monthLabel(monthStr: string): string {
  return new Date(monthStr + '-01T00:00:00').toLocaleDateString([], {
    month: 'long',
    year: 'numeric',
  })
}

export function MonthlyView({
  month,
  onPrev,
  onNext,
}: {
  month: string
  onPrev: () => void
  onNext: () => void
}) {
  const { data, isLoading } = useTeamMonthly(month)
  const [openUser, setOpenUser] = useState<TeamMonthlyUser | null>(null)
  const role = useAuthStore((s) => s.user?.role)
  const isHr = role === 'HR' || role === 'OWNER'
  const [addOpen, setAddOpen] = useState(false)

  return (
    <>
      <div className="bg-white border border-border rounded-lg overflow-hidden">
        <div className="flex flex-wrap gap-3 items-center justify-between px-5 py-3 border-b border-border bg-surface">
          <h2 className="text-sm font-medium text-ink">Monthly totals</h2>
          <div className="flex flex-wrap items-center gap-3">
            {isHr && <MonthlyExportActions data={isLoading ? undefined : data} />}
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
              <span className="text-xs text-muted min-w-40 text-center">{monthLabel(month)}</span>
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
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left bg-surface">
                  <th className="py-2 px-4 font-medium text-muted">User</th>
                  <th className="py-2 px-4 font-medium text-muted">Shift</th>
                  <th className="py-2 px-4 font-medium text-muted">Days present</th>
                  <th className="py-2 px-4 font-medium text-muted text-right">Total net</th>
                  <th className="py-2 px-4 font-medium text-muted text-right">On time</th>
                  <th className="py-2 px-4 font-medium text-muted text-right">Late</th>
                  <th className="py-2 px-4 font-medium text-muted text-right">Leave</th>
                  <th className="py-2 px-4 font-medium text-muted text-right">Absent</th>
                  <th className="py-2 px-4 font-medium text-muted text-right">Missed checkout</th>
                </tr>
              </thead>
              <tbody>
                {data.users.map((u) => (
                  <tr
                    key={u.user.id}
                    onClick={() => setOpenUser(u)}
                    className="border-b border-border last:border-b-0 hover:bg-surface cursor-pointer"
                  >
                    <td className="py-2 px-4">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <UserAvatar
                          name={`${u.user.firstName} ${u.user.lastName}`}
                          src={u.user.avatarUrl}
                          userId={u.user.id}
                          size="md"
                        />
                        <div className="min-w-0">
                          <div className="font-medium text-ink truncate hover:underline">
                            {u.user.firstName} {u.user.lastName}
                          </div>
                          <div className="text-[11px] text-muted uppercase tracking-wide">
                            {u.user.role}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-2 px-4">
                      <ShiftPill shift={u.user.shift} nameOnly />
                    </td>
                    <td className="py-2 px-4 text-muted tabular-nums">
                      {u.daysPresent} / {u.workdaysInMonth}
                    </td>
                    <td className="py-2 px-4 text-right tabular-nums font-medium text-ink">
                      {fmtHours(u.totals.netMs)}
                    </td>
                    <td className="py-2 px-4 text-right text-muted tabular-nums">
                      {u.summary.onTime}
                    </td>
                    <td className="py-2 px-4 text-right text-muted tabular-nums">
                      {u.summary.late}
                    </td>
                    <td className="py-2 px-4 text-right text-muted tabular-nums">
                      {u.summary.leaves.total}
                    </td>
                    <td className="py-2 px-4 text-right text-tag-red-text tabular-nums">
                      {u.summary.absent}
                    </td>
                    <td className="py-2 px-4 text-right text-muted tabular-nums">
                      {u.summary.missedCheckouts}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {openUser && (
        <MonthlyPersonModal user={openUser} month={month} onClose={() => setOpenUser(null)} />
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
