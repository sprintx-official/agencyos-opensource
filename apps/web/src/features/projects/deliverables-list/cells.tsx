import { useEffect, useRef, useState } from 'react'
import { useHideFinance, FINANCE_MASK } from '@/shared/components/money'
import { InlineTextCell } from '@/shared/components/list-kit/inline-text-cell'
import { DateCellPicker } from '@/shared/components/date-time-picker/date-cell-picker'

type SaveFn<T> = (value: T) => Promise<void> | void

export function EditableTextCell({
  value,
  onSave,
  placeholder = '—',
}: {
  value: string | null
  onSave: SaveFn<string | null>
  placeholder?: string
}) {
  return (
    <InlineTextCell
      value={value ?? ''}
      onSave={(next) => onSave(next || null)}
      placeholder={placeholder}
    />
  )
}

export function EditableNumberCell({
  value,
  onSave,
  prefix,
  integer,
  mask,
}: {
  value: number | string | null
  onSave: SaveFn<number | null>
  prefix?: string
  integer?: boolean
  mask?: boolean
}) {
  const hideFinance = useHideFinance()
  const num = value == null || value === '' ? null : Number(value)
  const [editing, setEditing] = useState(false)
  const masked = mask && hideFinance
  const [draft, setDraft] = useState(num?.toString() ?? '')
  const inputRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (editing) {
      setDraft(num?.toString() ?? '')
      setTimeout(() => inputRef.current?.select(), 0)
    }
  }, [editing, num])

  async function save() {
    const trimmed = draft.trim()
    let next = trimmed === '' ? null : Number(trimmed)
    if (next != null && Number.isNaN(next)) {
      setEditing(false)
      return
    }
    if (next != null && integer) next = Math.round(next)
    if (next === num) {
      setEditing(false)
      return
    }
    try {
      await onSave(next)
    } finally {
      setEditing(false)
    }
  }

  if (editing && !masked) {
    return (
      <input
        ref={inputRef}
        type="number"
        step={integer ? '1' : 'any'}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            save()
          }
          if (e.key === 'Escape') setEditing(false)
        }}
        className="w-full bg-transparent text-sm text-ink outline-none border-b border-ink/30 focus:border-ink py-0.5 tabular-nums"
      />
    )
  }
  const display = masked
    ? FINANCE_MASK
    : num == null
      ? null
      : `${prefix ?? ''}${num.toLocaleString()}`
  return (
    <button
      data-manage-value="projects"
      type="button"
      onClick={() => !masked && setEditing(true)}
      disabled={masked}
      className="text-left w-full truncate text-sm hover:bg-warm/50 rounded px-1 -mx-1 py-0.5 transition-colors cursor-text tabular-nums disabled:cursor-not-allowed"
      title={masked ? 'Finance is hidden' : 'Click to edit'}
    >
      {display ?? <span className="text-muted">—</span>}
    </button>
  )
}

export function EditableDateCell({
  value,
  onSave,
  readOnly,
}: {
  value: string | null
  onSave: SaveFn<string | null>
  readOnly?: boolean
}) {
  return <DateCellPicker value={value} onSave={onSave} readOnly={readOnly} />
}

function toMonthInput(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 7)
}

function formatMonth(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString(undefined, { month: 'short', year: 'numeric', timeZone: 'UTC' })
}

// bookingMonth is stored as a date (first of the month). Edit it with a native
// month picker; persist as an ISO timestamp at the start of that UTC month.
export function EditableMonthCell({
  value,
  onSave,
}: {
  value: string | null
  onSave: SaveFn<string | null>
}) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(toMonthInput(value))
  const inputRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (editing) {
      setDraft(toMonthInput(value))
      setTimeout(() => inputRef.current?.focus(), 0)
    }
  }, [editing, value])

  async function save(next: string) {
    const iso = next ? new Date(`${next}-01T00:00:00.000Z`).toISOString() : null
    if (iso === (value ? new Date(value).toISOString() : null)) {
      setEditing(false)
      return
    }
    try {
      await onSave(iso)
    } finally {
      setEditing(false)
    }
  }

  if (editing) {
    return (
      <input
        ref={inputRef}
        type="month"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => save(draft)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') save(draft)
          if (e.key === 'Escape') setEditing(false)
        }}
        className="w-full bg-transparent text-sm text-ink outline-none border-b border-ink/30 focus:border-ink py-0.5"
      />
    )
  }
  return (
    <button
      data-manage-value="projects"
      type="button"
      onClick={() => setEditing(true)}
      className="text-left w-full truncate text-[12px] hover:bg-warm/50 rounded px-1 -mx-1 py-0.5 transition-colors cursor-text"
      title="Click to edit"
    >
      {value ? formatMonth(value) : <span className="text-muted">—</span>}
    </button>
  )
}
