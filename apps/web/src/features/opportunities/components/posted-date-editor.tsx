import { DateInput } from '@/shared/components/date-time-picker/date-input'
import { useState } from 'react'
import { timeAgo } from '@/shared/lib/utils'

interface PostedDateEditorProps {
  value: string | null
  onChange: (iso: string | null) => void
}

function formatDisplayDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

// Local calendar day, not UTC, so evenings in negative offsets do not shift a day.
function toLocalDateInput(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

// Local midnight; avoids the new Date('YYYY-MM-DD') UTC trap.
function fromLocalDateInput(value: string): string | null {
  if (!value) return null
  const [yStr, mStr, dStr] = value.split('-')
  const y = Number(yStr)
  const m = Number(mStr)
  const d = Number(dStr)
  if (!y || !m || !d) return null
  return new Date(y, m - 1, d).toISOString()
}

export function PostedDateEditor({ value, onChange }: PostedDateEditorProps) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')

  function startEdit() {
    setDraft(toLocalDateInput(value))
    setEditing(true)
  }

  function commit(next: string) {
    setEditing(false)
    const iso = fromLocalDateInput(next)
    if ((iso ?? null) === (value ?? null)) return
    onChange(iso)
  }

  if (editing) {
    return (
      <DateInput
        type="date"
        value={draft}
        autoFocus
        onChange={(e) => setDraft(e.target.value)}
        onBlur={(e) => commit(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commit((e.target as HTMLInputElement).value)
          if (e.key === 'Escape') setEditing(false)
        }}
        className="text-xs text-ink bg-transparent border-b border-ink/30 focus:border-ink outline-none py-0.5 max-w-[150px]"
      />
    )
  }

  return (
    <button
      data-manage-value="opportunities"
      type="button"
      onClick={startEdit}
      className="text-xs font-medium text-ink text-right hover:bg-warm/50 rounded px-1 -mx-1 py-0.5 transition-colors cursor-text"
      title="Click to edit"
    >
      {value ? (
        <>
          {formatDisplayDate(value)}{' '}
          <span className="text-muted font-normal">({timeAgo(value)})</span>
        </>
      ) : (
        <span className="text-muted">— Set date</span>
      )}
    </button>
  )
}
