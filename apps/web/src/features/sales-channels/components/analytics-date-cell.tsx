import { DateInput } from '@/shared/components/date-time-picker/date-input'
import { useEffect, useRef, useState } from 'react'

interface Props {
  value: string
  onSave: (value: string) => Promise<void>
}

export function AnalyticsDateCell({ value, onSave }: Props) {
  const savedValue = toDateInputValue(value)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(savedValue)
  const [saving, setSaving] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!editing) return
    setDraft(savedValue)
    inputRef.current?.focus()
  }, [editing, savedValue])

  async function save() {
    if (!draft || draft === savedValue) {
      setEditing(false)
      return
    }

    setSaving(true)
    try {
      await onSave(draft)
      setEditing(false)
    } catch {
      setDraft(savedValue)
      setEditing(false)
    } finally {
      setSaving(false)
    }
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter') {
      event.preventDefault()
      void save()
    }
    if (event.key === 'Escape') {
      setDraft(savedValue)
      setEditing(false)
    }
  }

  if (editing) {
    return (
      <DateInput
        ref={inputRef}
        type="date"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={() => void save()}
        onKeyDown={handleKeyDown}
        disabled={saving}
        className="w-full min-w-0 max-w-full bg-transparent text-sm text-ink outline-none border-b border-ink/30 focus:border-ink py-0.5"
      />
    )
  }

  return (
    <button
      data-manage-value="salesChannels"
      type="button"
      onClick={() => setEditing(true)}
      className="text-left w-full truncate text-sm text-ink hover:bg-warm/50 rounded px-1 -mx-1 py-0.5 transition-colors cursor-text"
      title="Click to edit"
    >
      {formatDate(savedValue)}
    </button>
  )
}

function toDateInputValue(value: string): string {
  return value.slice(0, 10)
}

function formatDate(value: string): string {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, month - 1, day).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}
