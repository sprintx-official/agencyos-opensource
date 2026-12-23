import { taskPropertyControl } from './task-property-styles'
import { DateInput } from '@/shared/components/date-time-picker/date-input'
import { useRef, useState } from 'react'
import { formatHours } from '../tasks.utils'

function formatTaskDate(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export function ClickToEditNumber({
  value,
  onChange,
  suffix = '',
  placeholder = '—',
  disabled = false,
}: {
  value: number | null
  onChange: (value: number | null) => void
  suffix?: string
  placeholder?: string
  disabled?: boolean
}) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  const startEdit = () => {
    if (disabled) return
    setDraft(value != null ? String(value) : '')
    setEditing(true)
    setTimeout(() => inputRef.current?.focus(), 0)
  }

  const commit = () => {
    setEditing(false)
    const number = parseFloat(draft)
    onChange(isNaN(number) ? null : number)
  }

  if (editing) {
    return (
      <input
        ref={inputRef}
        type="text"
        inputMode="decimal"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => event.key === 'Enter' && commit()}
        className="min-h-8 min-w-0 flex-1 rounded-md border border-ink/30 bg-white px-2 py-1 text-right text-xs font-medium text-ink outline-none focus:ring-2 focus:ring-ink/20 lg:text-left"
      />
    )
  }

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={startEdit}
      className={`${taskPropertyControl} min-w-0 flex-1 text-right text-ink lg:text-left`}
    >
      {value != null ? (suffix === 'h' ? formatHours(value) : `${value}${suffix}`) : placeholder}
    </button>
  )
}

export function ClickToEditDate({
  value,
  onChange,
  overdue = false,
  disabled = false,
}: {
  value: string | null
  onChange: (value: string | null) => void
  overdue?: boolean
  disabled?: boolean
}) {
  const inputRef = useRef<HTMLInputElement>(null)

  return (
    <div className="relative min-w-0 flex-1">
      <button
        type="button"
        disabled={disabled}
        title="Choose date"
        onClick={() => inputRef.current?.click()}
        className={`${taskPropertyControl} text-right lg:text-left ${
          overdue ? 'text-tag-red-text' : value ? 'text-ink' : 'text-muted'
        }`}
      >
        {value ? formatTaskDate(value) : '—'}
        {overdue ? <span className="ml-1 text-[10px] opacity-70">overdue</span> : null}
      </button>
      <DateInput
        ref={inputRef}
        type="date"
        disabled={disabled}
        value={value ? value.slice(0, 10) : ''}
        onChange={(event) => onChange(event.target.value || null)}
        className="pointer-events-none absolute inset-0 size-full opacity-0"
        tabIndex={-1}
      />
    </div>
  )
}
