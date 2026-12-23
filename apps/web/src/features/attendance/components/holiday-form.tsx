import { useState, type FormEvent } from 'react'
import { SelectMenu } from '@/shared/components/select-menu'
import { DateInput } from '@/shared/components/date-time-picker/date-input'
import { useYearlyRoster } from '../hooks/use-yearly-attendance'

interface HolidayFormValue {
  name: string
  date: string
  days?: 0.5 | 1
  userIds?: string[]
}
interface Props {
  submit: (event: FormEvent<HTMLFormElement>, body: Record<string, unknown>) => void
  busy: boolean
  inputClass: string
  initialValue?: HolidayFormValue
  submitLabel?: string
  title?: string
  onCancel?: () => void
}

export function HolidayForm({
  submit,
  busy,
  inputClass,
  initialValue,
  submitLabel = 'Save holiday',
  title = 'New company holiday',
  onCancel,
}: Props) {
  const [value, setValue] = useState({
    name: initialValue?.name ?? '',
    date: initialValue?.date ?? new Date().toLocaleDateString('en-CA'),
    days: initialValue?.days ?? 1,
    userIds: initialValue?.userIds ?? [],
  })
  const [selectedOnly, setSelectedOnly] = useState(Boolean(initialValue?.userIds?.length))
  const [search, setSearch] = useState('')
  const roster = useYearlyRoster(selectedOnly)
  const validSelection = !selectedOnly || value.userIds.length > 0
  return (
    <form
      className="space-y-4 rounded-xl border border-border bg-white p-5"
      onSubmit={(event) => {
        if (!validSelection) {
          event.preventDefault()
          return
        }
        submit(event, { ...value, userIds: selectedOnly ? value.userIds : [] })
      }}
    >
      <h3 className="text-sm font-semibold text-ink">{title}</h3>
      <div className="grid gap-4 sm:grid-cols-3">
        <label className="space-y-1.5 text-xs font-medium text-ink">
          Holiday name
          <input
            required
            minLength={2}
            maxLength={100}
            aria-label="Holiday name"
            placeholder="Company tour"
            value={value.name}
            onChange={(event) => setValue({ ...value, name: event.target.value })}
            className={`w-full ${inputClass}`}
          />
        </label>
        <label className="space-y-1.5 text-xs font-medium text-ink">
          Date
          <DateInput
            required
            aria-label="Holiday date"
            type="date"
            value={value.date}
            onChange={(event) => setValue({ ...value, date: event.target.value })}
            className={`w-full ${inputClass}`}
          />
        </label>
        <label className="space-y-1.5 text-xs font-medium text-ink">
          Allowance
          <SelectMenu
            ariaLabel="Holiday allowance"
            value={String(value.days)}
            options={[
              { value: '1', label: 'Full day · 1 day' },
              { value: '0.5', label: 'Half day · 0.5 day' },
            ]}
            onChange={(v) => setValue({ ...value, days: Number(v) as 0.5 | 1 })}
            className="w-full"
          />
        </label>
      </div>
      <label className="block space-y-1.5 text-xs font-medium text-ink">
        Applies to
        <SelectMenu
          ariaLabel="Holiday recipients"
          value={selectedOnly ? 'selected' : 'everyone'}
          options={[
            { value: 'everyone', label: 'Everyone' },
            { value: 'selected', label: 'Selected employees' },
          ]}
          onChange={(v) => setSelectedOnly(v === 'selected')}
          className="block w-full sm:max-w-xs"
        />
      </label>
      {selectedOnly && (
        <div className="space-y-2">
          <input
            aria-label="Find holiday recipients"
            placeholder="Find an employee…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className={`w-full ${inputClass}`}
          />
          {roster.isPending ? (
            <p role="status" className="text-xs text-muted">
              Loading employees…
            </p>
          ) : roster.isError ? (
            <p role="alert" className="text-xs text-red-700">
              Could not load employees.{' '}
              <button type="button" className="underline" onClick={() => void roster.refetch()}>
                Try again
              </button>
            </p>
          ) : (
            <div className="grid max-h-48 gap-2 overflow-y-auto rounded-lg border border-border p-3 sm:grid-cols-2">
              {roster.data
                ?.filter((user) =>
                  `${user.firstName} ${user.lastName}`.toLowerCase().includes(search.toLowerCase()),
                )
                .map((user) => (
                  <label key={user.id} className="flex items-center gap-2 text-xs text-ink">
                    <input
                      type="checkbox"
                      checked={value.userIds.includes(user.id)}
                      onChange={(event) =>
                        setValue({
                          ...value,
                          userIds: event.target.checked
                            ? [...value.userIds, user.id]
                            : value.userIds.filter((id) => id !== user.id),
                        })
                      }
                    />
                    {user.firstName} {user.lastName}
                    {user.status === 'INACTIVE' ? ' (Inactive)' : ''}
                  </label>
                ))}
            </div>
          )}
          <p className="text-xs text-muted">
            {value.userIds.length} selected
            {!validSelection ? ' · Select at least one employee.' : ''}
          </p>
        </div>
      )}
      <p className="text-xs leading-relaxed text-muted">
        Paid time off without using employee leave balances. A half holiday reduces the required day
        to 0.5; shift start times stay the same.
      </p>
      <div className="flex items-center gap-2">
        <button
          type="submit"
          disabled={
            busy || !validSelection || (selectedOnly && (roster.isError || roster.isPending))
          }
          className="cursor-pointer rounded-lg bg-accent px-4 py-2 text-xs font-medium text-white disabled:opacity-40"
        >
          {busy ? 'Saving…' : submitLabel}
        </button>
        {onCancel && (
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="cursor-pointer rounded-lg border border-border px-4 py-2 text-xs text-ink"
          >
            Cancel
          </button>
        )}
      </div>
    </form>
  )
}
