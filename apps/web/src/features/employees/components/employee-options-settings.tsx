import { useId, useState, type FormEvent } from 'react'
import { BriefcaseBusiness, Building2, Plus, X } from 'lucide-react'
import { toast } from 'sonner'
import { extractErrorMessage } from '@/shared/lib/api'
import {
  useEmployeeOptions,
  useSaveEmployeeOption,
  type EmployeeOption,
  type EmployeeOptionKind,
} from '../api/employee-options'

export function EmployeeOptionsSettings() {
  const options = useEmployeeOptions()

  if (options.isError) {
    return (
      <p role="alert" className="rounded-xl border border-border bg-panel p-5 text-sm text-muted">
        Could not load Employee settings.{' '}
        <button type="button" className="underline" onClick={() => void options.refetch()}>
          Try again
        </button>
      </p>
    )
  }
  if (options.isPending)
    return (
      <p role="status" className="text-sm text-muted">
        Loading settings…
      </p>
    )

  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <OptionsList kind="DEPARTMENT" options={options.data} />
      <OptionsList kind="DESIGNATION" options={options.data} />
    </div>
  )
}

function OptionsList({ kind, options }: { kind: EmployeeOptionKind; options: EmployeeOption[] }) {
  const [name, setName] = useState('')
  const inputId = useId()
  const save = useSaveEmployeeOption()
  const department = kind === 'DEPARTMENT'
  const label = department ? 'department' : 'designation'
  const Icon = department ? Building2 : BriefcaseBusiness
  const entries = options.filter((item) => item.kind === kind)

  async function update(optionName: string, active: boolean) {
    try {
      await save.mutateAsync({ kind, name: optionName, active })
      if (active) setName('')
      toast.success(active ? 'Option saved' : 'Option removed')
    } catch (error) {
      toast.error(extractErrorMessage(error, 'Could not save Employee settings'))
    }
  }

  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (name.trim()) void update(name.trim(), true)
  }

  return (
    <section className="rounded-xl border border-border bg-panel">
      <h2 className="flex items-center gap-2 border-b border-border px-5 py-3 font-semibold text-ink">
        <Icon className="size-4 text-muted" aria-hidden="true" />
        {department ? 'Departments' : 'Designations'}
      </h2>
      <div className="p-5">
        <form onSubmit={add} className="flex items-end gap-2">
          <div className="min-w-0 flex-1">
            <label htmlFor={inputId} className="mb-1 block text-xs font-medium text-muted">
              New {label}
            </label>
            <input
              id={inputId}
              required
              maxLength={100}
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="min-h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm text-ink"
            />
          </div>
          <button
            data-manage="employees"
            type="submit"
            disabled={save.isPending || !name.trim()}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-ink px-3 text-sm font-medium text-panel disabled:opacity-50"
          >
            <Plus className="size-4" aria-hidden="true" /> Add
          </button>
        </form>
        {entries.length ? (
          <ul className="mt-4 divide-y divide-border">
            {entries.map(({ name: option }) => (
              <li key={option} className="flex items-center justify-between gap-2 py-2">
                <span className="wrap-break-word text-sm text-ink">{option}</span>
                <button
                  data-manage="employees"
                  type="button"
                  disabled={save.isPending}
                  aria-label={`Remove ${option} from ${label} options`}
                  onClick={() => void update(option, false)}
                  className="rounded-md p-2 text-muted hover:bg-warm hover:text-ink disabled:opacity-50"
                >
                  <X aria-hidden="true" className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-sm text-muted">No {label} options yet.</p>
        )}
      </div>
    </section>
  )
}
