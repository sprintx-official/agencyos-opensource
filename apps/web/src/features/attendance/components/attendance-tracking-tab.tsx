import { useState } from 'react'
import { UserAvatar } from '@/shared/components/user-avatar'
import {
  useAttendanceTracking,
  useUpdateAttendanceTracking,
} from '../hooks/use-attendance-tracking'

export function AttendanceTrackingTab() {
  const [search, setSearch] = useState('')
  const query = useAttendanceTracking()
  const update = useUpdateAttendanceTracking()
  const term = search.trim().toLowerCase()
  const users = (query.data ?? []).filter((user) =>
    `${user.firstName} ${user.lastName}`.toLowerCase().includes(term),
  )
  return (
    <section className="rounded-xl border border-border bg-white">
      <div className="border-b border-border px-5 py-4">
        <h2 className="text-sm font-semibold text-ink">Attendance tracking</h2>
        <p className="mt-1 text-xs text-muted">
          Turn off tracking for staff who do not need daily attendance. They will be excluded from
          team attendance lists, totals, yearly selection, and monthly exports across all dates.
          Records are kept and hours tracking remains available.
        </p>
        <input
          aria-label="Search attendance preferences"
          placeholder="Search employees…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="mt-4 w-full max-w-sm rounded-md border border-border px-3 py-2 text-sm outline-none focus:ring-1 focus:ring-accent"
        />
      </div>
      {query.isPending ? (
        <p role="status" className="p-5 text-sm text-muted">
          Loading employees…
        </p>
      ) : query.isError ? (
        <div role="alert" className="p-5 text-sm text-muted">
          Could not load employees.{' '}
          <button
            type="button"
            onClick={() => void query.refetch()}
            className="cursor-pointer text-accent underline"
          >
            Try again
          </button>
        </div>
      ) : users.length === 0 ? (
        <p className="p-5 text-sm text-muted">No employees found.</p>
      ) : (
        <ul className="divide-y divide-border">
          {users.map((user) => {
            const tracked = user.attendanceTracked !== false
            const name = `${user.firstName} ${user.lastName}`
            return (
              <li key={user.id} className="flex items-center justify-between gap-4 px-5 py-3">
                <div className="flex min-w-0 items-center gap-3">
                  <UserAvatar name={name} src={user.avatarUrl} size="md" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink">
                      {name}
                      {user.status === 'INACTIVE' && (
                        <span className="ml-2 text-xs font-normal text-muted">Inactive</span>
                      )}
                    </p>
                    <p className="text-xs text-muted">
                      {tracked ? 'Included in team attendance' : 'Excluded from team attendance'}
                    </p>
                  </div>
                </div>
                <label className="flex shrink-0 cursor-pointer items-center gap-2 text-xs text-ink">
                  <input
                    data-manage-value="teamAttendance"
                    type="checkbox"
                    role="switch"
                    aria-label={`Track attendance for ${name}`}
                    checked={tracked}
                    disabled={update.isPending}
                    onChange={(event) =>
                      update.mutate({ userId: user.id, attendanceTracked: event.target.checked })
                    }
                    className="accent-accent"
                  />
                  Track attendance
                </label>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
