import { useState } from 'react'
import { SelectMenu } from '@/shared/components/select-menu'
import { YEAR_OPTIONS } from '../lib/year-options'
import { SearchSelect } from '@/shared/components/search-select'
import { useAuthStore } from '@/shared/lib/auth'
import type { YearlyAttendanceDay } from '@agencyos/types'
import { AddAttendanceModal } from './add-attendance-modal'
import { MarkLeaveModal } from './mark-leave-modal'
import { useYearlyAttendance, useYearlyRoster } from '../hooks/use-yearly-attendance'
import { YearlyCalendar } from './yearly-calendar'
import { YearlySummary, YearlyTotals } from './yearly-summary'

export function YearlyView({
  team = false,
  employeeUserId,
}: {
  team?: boolean
  employeeUserId?: string
}) {
  const selectEmployee = team && !employeeUserId
  const role = useAuthStore((state) => state.user?.role)
  const canManage = (team || !!employeeUserId) && (role === 'HR' || role === 'OWNER')
  const [attendanceTarget, setAttendanceTarget] = useState<{
    user: { id: string; firstName: string; lastName: string }
    date: string
  } | null>(null)
  const [leaveTarget, setLeaveTarget] = useState<{
    userId: string
    name: string
    day: YearlyAttendanceDay
  } | null>(null)
  const [year, setYear] = useState(new Date().getFullYear())
  const [selectedUserId, setSelectedUserId] = useState('')
  const roster = useYearlyRoster(selectEmployee, true)
  const userId =
    employeeUserId ??
    (selectEmployee
      ? (roster.data?.find((user) => user.id === selectedUserId)?.id ?? roster.data?.[0]?.id)
      : undefined)
  const report = useYearlyAttendance(year, userId, !selectEmployee || Boolean(userId))
  const data = report.data
  const controlClass =
    'rounded-md border border-border bg-white px-3 py-2 text-xs text-ink focus-visible:outline-2 focus-visible:outline-accent'

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {!report.isPending &&
          !report.isError &&
          (!selectEmployee || (!roster.isError && Boolean(roster.data?.length))) &&
          data && (
            <div className="flex flex-wrap items-center gap-x-8 gap-y-2">
              <div>
                <h2 className="text-base font-semibold text-ink">
                  {data.user.firstName} {data.user.lastName}
                </h2>
                <p className="mt-1 text-xs text-muted">
                  {data.user.shift?.name ?? 'No shift assigned'} · {data.year}
                </p>
              </div>
              <p className="text-xs text-muted">
                Employee start date{' '}
                <span className="ml-2 font-medium text-ink">
                  {data.joiningDate
                    ? new Date(`${data.joiningDate}T00:00:00`).toLocaleDateString('en-GB', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })
                    : 'Not recorded'}
                </span>
              </p>
            </div>
          )}
        <div className="flex flex-wrap items-center gap-2">
          {selectEmployee && (
            <SearchSelect
              ariaLabel="Employee"
              value={userId ?? ''}
              onChange={setSelectedUserId}
              options={(roster.data ?? []).map((user) => ({
                id: user.id,
                name: `${user.firstName} ${user.lastName}${user.status === 'INACTIVE' ? ' (Inactive)' : ''}`,
              }))}
              placeholder="Select employee"
              searchPlaceholder="Search employees…"
              variant="form"
              allowEmpty={false}
              className="w-60 max-w-full"
              disabled={roster.isPending || roster.isError}
            />
          )}
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Previous year"
              disabled={year <= 2000}
              onClick={() => setYear((value) => value - 1)}
              className={`${controlClass} cursor-pointer disabled:opacity-40`}
            >
              ←
            </button>
            <SelectMenu
              ariaLabel="Year"
              value={String(year)}
              options={YEAR_OPTIONS}
              onChange={(v) => setYear(Number(v))}
              className="min-w-0!"
            />
            <button
              type="button"
              aria-label="Next year"
              disabled={year >= 2100}
              onClick={() => setYear((value) => value + 1)}
              className={`${controlClass} cursor-pointer disabled:opacity-40`}
            >
              →
            </button>
          </div>
        </div>
      </div>

      {selectEmployee && roster.isError ? (
        <div
          role="alert"
          className="rounded-xl border border-border bg-white p-6 text-sm text-muted"
        >
          Could not load employees.{' '}
          <button
            type="button"
            onClick={() => void roster.refetch()}
            className="cursor-pointer text-accent underline"
          >
            Try again
          </button>
        </div>
      ) : selectEmployee && !roster.isPending && !roster.data?.length ? (
        <p className="rounded-xl border border-border bg-white p-6 text-sm text-muted">
          No employees available.
        </p>
      ) : report.isError ? (
        <div
          role="alert"
          className="rounded-xl border border-border bg-white p-6 text-sm text-muted"
        >
          Could not load the yearly report.{' '}
          <button
            type="button"
            onClick={() => void report.refetch()}
            className="cursor-pointer text-accent underline"
          >
            Try again
          </button>
        </div>
      ) : report.isPending || !data ? (
        <div
          role="status"
          className="flex items-center justify-center gap-3 rounded-xl border border-border bg-white p-16 text-sm text-muted"
        >
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-border border-t-accent" />
          Loading yearly report…
        </div>
      ) : (
        <>
          <YearlyTotals summary={data.summary} />
          <div className="grid min-w-0 gap-4 min-[1900px]:grid-cols-2">
            <YearlyCalendar
              key={`${data.user.id}-${data.year}`}
              months={data.months}
              onAddAttendance={
                canManage
                  ? (day) => setAttendanceTarget({ user: data.user, date: day.date })
                  : undefined
              }
              onManageLeave={
                canManage
                  ? (day) =>
                      setLeaveTarget({
                        userId: data.user.id,
                        name: `${data.user.firstName} ${data.user.lastName}`,
                        day,
                      })
                  : undefined
              }
            />
            <YearlySummary data={data} />
          </div>
          <p className="text-[11px] leading-relaxed text-muted">
            Off days and unrecorded absences use the current assigned shift. Future days are not
            counted as absent.
            {!data.hasShift && ' No shift is assigned, so absences are not inferred.'} Company
            holidays reduce the required attendance; half holidays leave 0.5 day required.
          </p>
        </>
      )}
      {attendanceTarget && (
        <AddAttendanceModal
          key={`${attendanceTarget.user.id}:${attendanceTarget.date}`}
          defaultDate={attendanceTarget.date}
          defaultUserId={attendanceTarget.user.id}
          roster={[attendanceTarget.user]}
          lockUser
          onClose={() => setAttendanceTarget(null)}
        />
      )}
      {leaveTarget && (
        <MarkLeaveModal
          key={`${leaveTarget.userId}:${leaveTarget.day.date}`}
          userId={leaveTarget.userId}
          userName={leaveTarget.name}
          date={leaveTarget.day.date}
          currentReason={leaveTarget.day.record?.leaveReason}
          currentNote={leaveTarget.day.record?.leaveNote}
          onClose={() => setLeaveTarget(null)}
        />
      )}
    </div>
  )
}
