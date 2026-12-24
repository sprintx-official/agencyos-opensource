import { useState } from 'react'
import { SelectMenu } from '@/shared/components/select-menu'
import { YEAR_OPTIONS } from '../lib/year-options'
import type { AttendanceHoliday } from '@agencyos/types'
import { Popover } from '@/shared/components/popover'
import { HolidayForm } from './holiday-form'
import { useHolidays, useHolidayMutation } from '../hooks/use-holidays'

export function HolidaysTab() {
  const holidays = useHolidays()
  const mutation = useHolidayMutation()
  const [draft, setDraft] = useState<AttendanceHoliday | 'new' | null>(null)
  const [deleting, setDeleting] = useState<AttendanceHoliday | null>(null)
  const [menu, setMenu] = useState<{ holiday: AttendanceHoliday; anchor: HTMLElement } | null>(null)
  const [year, setYear] = useState(new Date().getFullYear())
  const rows = holidays.data?.filter((holiday) => Number(holiday.date.slice(0, 4)) === year) ?? []
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-ink">Company holidays</h2>
          <p className="mt-1 text-xs text-muted">
            Paid full and half days for everyone or selected employees.
          </p>
        </div>
        <div className="flex gap-2">
          <SelectMenu
            ariaLabel="Holiday year"
            value={String(year)}
            options={YEAR_OPTIONS}
            onChange={(v) => setYear(Number(v))}
            className="min-w-0!"
          />
          <button
            data-manage="teamAttendance"
            type="button"
            onClick={() => {
              setDraft('new')
              setDeleting(null)
            }}
            className="cursor-pointer rounded-lg bg-accent px-4 py-2 text-xs font-medium text-white"
          >
            Add holiday
          </button>
        </div>
      </div>
      {draft && (
        <HolidayForm
          key={typeof draft === 'string' ? 'new' : draft.id}
          title={draft === 'new' ? 'New company holiday' : 'Edit company holiday'}
          initialValue={
            draft === 'new'
              ? undefined
              : {
                  name: draft.name,
                  date: draft.date.slice(0, 10),
                  days: draft.days,
                  userIds: draft.userIds,
                }
          }
          inputClass="rounded-lg border border-border bg-white px-3 py-2 text-sm font-normal text-ink"
          busy={mutation.isPending}
          onCancel={() => setDraft(null)}
          submit={(event, body) => {
            event.preventDefault()
            mutation.mutate(
              { id: draft === 'new' ? undefined : draft.id, body },
              {
                onSuccess: () => {
                  setDraft(null)
                  setYear(Number(String(body.date).slice(0, 4)))
                },
              },
            )
          }}
        />
      )}
      {deleting && (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-ink"
        >
          <span>
            Delete “{deleting.name}”? Attendance and leave calculations will use the updated
            calendar.
          </span>
          <button
            type="button"
            disabled={mutation.isPending}
            onClick={() =>
              mutation.mutate(
                { id: deleting.id, remove: true },
                { onSuccess: () => setDeleting(null) },
              )
            }
            className="cursor-pointer rounded-md bg-red-700 px-3 py-1.5 text-xs text-white"
          >
            Delete holiday
          </button>
          <button
            type="button"
            onClick={() => setDeleting(null)}
            className="cursor-pointer text-xs underline"
          >
            Cancel
          </button>
        </div>
      )}
      {holidays.isPending ? (
        <p role="status" className="p-8 text-sm text-muted">
          Loading holidays…
        </p>
      ) : holidays.isError ? (
        <p role="alert" className="p-8 text-sm text-red-700">
          Could not load holidays.{' '}
          <button type="button" className="underline" onClick={() => void holidays.refetch()}>
            Try again
          </button>
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-white">
          <table className="w-full min-w-140 text-left text-sm">
            <thead className="bg-surface text-xs text-muted">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th>Holiday</th>
                <th>Allowance</th>
                <th>Applies to</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {rows.map((holiday) => (
                <tr
                  key={holiday.id}
                  onContextMenu={(event) => {
                    event.preventDefault()
                    setMenu({ holiday, anchor: event.currentTarget })
                  }}
                  className="border-t border-border text-ink"
                >
                  <td className="px-4 py-3 text-xs">
                    {new Date(`${holiday.date.slice(0, 10)}T00:00:00`).toLocaleDateString('en-GB', {
                      day: '2-digit',
                      month: 'short',
                    })}
                  </td>
                  <td className="font-medium">{holiday.name}</td>
                  <td className="text-xs">{holiday.days === 0.5 ? '½ day' : '1 day'}</td>
                  <td className="text-xs text-muted">
                    {holiday.userIds.length
                      ? `${holiday.userIds.length} employee${holiday.userIds.length === 1 ? '' : 's'}`
                      : 'Everyone'}
                  </td>
                  <td className="p-2 text-right">
                    <button
                      type="button"
                      aria-label={`Actions for ${holiday.name}`}
                      className="cursor-pointer rounded-md px-3 py-2 hover:bg-warm"
                      onClick={(event) => setMenu({ holiday, anchor: event.currentTarget })}
                    >
                      •••
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length === 0 && (
            <p className="p-10 text-center text-sm text-muted">
              No holidays for {year}. Add a full or half holiday to get started.
            </p>
          )}
        </div>
      )}
      <Popover
        anchorElement={menu?.anchor}
        open={menu !== null}
        onClose={() => setMenu(null)}
        align="end"
      >
        <div role="menu" className="w-40 rounded-lg border border-border bg-white p-1 shadow-lg">
          <button
            data-manage="teamAttendance"
            type="button"
            role="menuitem"
            className="block w-full cursor-pointer rounded px-3 py-2 text-left text-xs text-ink hover:bg-warm"
            onClick={() => {
              if (menu) setDraft(menu.holiday)
              setMenu(null)
              setDeleting(null)
            }}
          >
            Edit holiday
          </button>
          <button
            data-manage="teamAttendance"
            type="button"
            role="menuitem"
            className="block w-full cursor-pointer rounded px-3 py-2 text-left text-xs text-red-700 hover:bg-red-50"
            onClick={() => {
              if (menu) setDeleting(menu.holiday)
              setMenu(null)
            }}
          >
            Delete holiday
          </button>
        </div>
      </Popover>
    </div>
  )
}
