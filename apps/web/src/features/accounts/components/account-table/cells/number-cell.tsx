import { useState, useRef, useEffect } from 'react'
import { useHideFinance, useMaskCurrency } from '@/shared/components/money'

interface NumberCellProps {
  value: number | null
  prefix?: string
  onSave: (value: number | null) => Promise<void>
}

export function NumberCell({ value, prefix, onSave }: NumberCellProps) {
  const hideFinance = useHideFinance()
  const maskCurrency = useMaskCurrency()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(value?.toString() ?? '')
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (editing) {
      setDraft(value?.toString() ?? '')
      setTimeout(() => inputRef.current?.select(), 0)
    }
  }, [editing, value])

  async function save() {
    const trimmed = draft.trim()
    const next = trimmed === '' ? null : Number(trimmed)
    if (next !== null && Number.isNaN(next)) {
      setEditing(false)
      return
    }
    if (next === value) {
      setEditing(false)
      return
    }
    try {
      await onSave(next)
    } finally {
      setEditing(false)
    }
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter') {
      e.preventDefault()
      save()
    }
    if (e.key === 'Escape') setEditing(false)
  }

  if (editing) {
    return (
      <div className="flex items-center gap-0.5">
        {prefix && <span className="text-sm text-muted">{prefix}</span>}
        <input
          ref={inputRef}
          type="number"
          step="any"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={save}
          onKeyDown={handleKeyDown}
          className="w-full bg-transparent text-sm text-ink outline-none border-b border-ink/30 focus:border-ink py-0.5 tabular-nums"
        />
      </div>
    )
  }

  const display = value == null ? null : prefix ? maskCurrency(value) : value.toLocaleString()

  return (
    <button
      data-manage-value="accounts"
      type="button"
      onClick={() => !(prefix && hideFinance) && setEditing(true)}
      disabled={!!prefix && hideFinance}
      className="text-left w-full truncate text-sm hover:bg-warm/50 rounded px-1 -mx-1 py-0.5 transition-colors cursor-text tabular-nums disabled:cursor-not-allowed"
      title={prefix && hideFinance ? 'Finance is hidden' : 'Click to edit'}
    >
      {display ?? <span className="text-muted">—</span>}
    </button>
  )
}
