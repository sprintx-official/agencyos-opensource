import { SelectMenu } from '@/shared/components/select-menu'
import { Modal } from '@/shared/components/modal'
import { DateInput } from '@/shared/components/date-time-picker/date-input'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { X } from 'lucide-react'
import { useCreateAttendance } from '../api'
import type { AttendanceLocation } from '../types'
import { TimePicker } from './time-picker'
import { todayLocalStr } from './date-helpers'
import { usePolicy } from '@/shared/hooks/use-policy'

interface RosterUser {
  id: string
  firstName: string
  lastName: string
}

interface Props {
  defaultDate: string
  roster: RosterUser[]
  defaultUserId?: string
  lockUser?: boolean
  onClose: () => void
}

function timeToISO(date: string, time: string): string {
  const [y, m, d] = date.split('-').map(Number)
  const [h, min] = time.split(':').map(Number)
  const dt = new Date(y, m - 1, d, h, min, 0, 0)
  return dt.toISOString()
}

function durationLabel(date: string, start: string, end: string): string {
  if (!start || !end) return ''
  const s = new Date(timeToISO(date, start)).getTime()
  const e = new Date(timeToISO(date, end)).getTime()
  if (e <= s) return ''
  const min = Math.round((e - s) / 60_000)
  const h = Math.floor(min / 60)
  const m = min % 60
  return `${h}h ${String(m).padStart(2, '0')}m`
}

export function AddAttendanceModal({
  defaultDate,
  roster,
  defaultUserId,
  lockUser,
  onClose,
}: Props) {
  const rules = usePolicy()
  const today = todayLocalStr()
  const safeDefault = defaultDate > today ? today : defaultDate

  const [userId, setUserId] = useState<string>(defaultUserId ?? '')
  const [date, setDate] = useState(safeDefault)
  const [checkInTime, setCheckInTime] = useState(rules.defaultShiftStart)
  const [checkOutTime, setCheckOutTime] = useState('')
  const [location, setLocation] = useState<AttendanceLocation>('OFFICE')

  const teammates = useMemo(
    () =>
      roster
        .slice()
        .sort((a, b) =>
          `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`),
        ),
    [roster],
  )

  const userOptions = useMemo(
    () => teammates.map((u) => ({ value: u.id, label: `${u.firstName} ${u.lastName}` })),
    [teammates],
  )

  const create = useCreateAttendance()

  const isFutureDate = date > today
  const rangeError = (() => {
    if (!checkOutTime) return null
    const s = new Date(timeToISO(date, checkInTime)).getTime()
    const e = new Date(timeToISO(date, checkOutTime)).getTime()
    return e <= s ? 'Check-out must be after check-in' : null
  })()
  const canSubmit = !!userId && !!checkInTime && !isFutureDate && !rangeError

  function submit() {
    const payload = {
      userId,
      date,
      checkedInAt: timeToISO(date, checkInTime),
      checkedOutAt: checkOutTime ? timeToISO(date, checkOutTime) : null,
      location,
    }
    create.mutate(payload, {
      onSuccess: () => {
        toast.success('Attendance record created')
        onClose()
      },
      onError: (err: unknown) => {
        const e = err as { response?: { data?: { error?: { code?: string } } } }
        const code = e?.response?.data?.error?.code
        if (code === 'ALREADY_EXISTS') {
          toast.error('Record already exists for that day — use Edit times instead.')
        } else if (code === 'FUTURE_DATE') {
          toast.error('Cannot create attendance for a future date')
        } else if (code === 'INVALID_TIME_RANGE') {
          toast.error('Check-out must be after check-in')
        } else if (code === 'NOT_FOUND') {
          toast.error('User not found')
        } else {
          toast.error('Failed to create attendance record')
        }
      },
    })
  }

  const duration = durationLabel(date, checkInTime, checkOutTime)

  return (
    <Modal
      open
      onClose={onClose}
      unstyled
      ariaLabelledBy="add-attendance-heading"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/30 p-4"
    >
      <div
        className="w-full max-w-md rounded-2xl border border-border bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute right-0 top-0 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-muted transition hover:bg-warm"
          >
            <X className="h-4 w-4" />
          </button>
          <h2
            id="add-attendance-heading"
            className="text-2xl font-medium text-ink"
            style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
          >
            Add attendance
          </h2>
          <p className="mt-1 text-sm text-muted">
            Manually record check-in / check-out for a user who forgot to log it.
          </p>
        </div>

        <div className="mt-5">
          <label
            htmlFor="add-att-user"
            className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-muted"
          >
            User
          </label>
          <SelectMenu
            id="add-att-user"
            ariaLabel="User"
            value={userId}
            options={userOptions}
            onChange={setUserId}
            placeholder={teammates.length === 0 ? 'No teammates available' : 'Select a user…'}
            disabled={lockUser || teammates.length === 0}
            className="w-full"
          />
        </div>

        <div className="mt-4">
          <label
            htmlFor="add-att-date"
            className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-muted"
          >
            Date
          </label>
          <DateInput
            id="add-att-date"
            type="date"
            value={date}
            max={today}
            onChange={(e) => setDate(e.target.value)}
            className="w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-tag-blue-text"
          />
          {isFutureDate && (
            <p className="mt-1 text-xs text-tag-red-text">Date cannot be in the future.</p>
          )}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-muted">
              Check-in
            </label>
            <TimePicker value={checkInTime} onChange={setCheckInTime} ariaLabel="Check-in time" />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-muted">
              Check-out <span className="text-muted/70 normal-case">(optional)</span>
            </label>
            <TimePicker
              value={checkOutTime}
              onChange={setCheckOutTime}
              ariaLabel="Check-out time"
            />
          </div>
        </div>
        {duration && <p className="mt-2 text-xs text-muted">Duration: {duration}</p>}
        {rangeError && <p className="mt-1 text-xs text-tag-red-text">{rangeError}</p>}

        <div className="mt-4">
          <span className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-muted">
            Location
          </span>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setLocation('OFFICE')}
              className={`rounded-full px-3 py-1 text-xs font-medium bg-tag-blue text-tag-blue-text cursor-pointer ${
                location === 'OFFICE' ? '' : 'opacity-50'
              }`}
            >
              Office
            </button>
            <button
              type="button"
              onClick={() => setLocation('REMOTE')}
              className={`rounded-full px-3 py-1 text-xs font-medium bg-tag-purple text-tag-purple-text cursor-pointer ${
                location === 'REMOTE' ? '' : 'opacity-50'
              }`}
            >
              Remote
            </button>
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 cursor-pointer items-center rounded-full border border-border bg-transparent px-4 text-sm font-medium text-ink transition hover:bg-warm"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!canSubmit || create.isPending}
            onClick={submit}
            className="inline-flex h-10 cursor-pointer items-center rounded-full bg-ink px-5 text-sm font-medium text-surface transition hover:bg-accent disabled:cursor-not-allowed disabled:opacity-40"
          >
            {create.isPending ? 'Saving…' : 'Create'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
