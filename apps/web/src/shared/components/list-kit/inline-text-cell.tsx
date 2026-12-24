import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { toast } from 'sonner'

interface InlineTextCellProps {
  value: string
  onSave: (value: string) => Promise<void> | void
  type?: 'text' | 'email' | 'number'
  required?: boolean
  placeholder?: string
  disabled?: boolean
  disabledHint?: string
  displayValue?: ReactNode
  prefix?: string
  discardOnError?: boolean
  className?: string
}

export function InlineTextCell({
  value,
  onSave,
  type = 'text',
  required,
  placeholder = '—',
  disabled,
  disabledHint,
  displayValue,
  prefix,
  discardOnError = false,
  className = '',
}: InlineTextCellProps) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(value)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const closing = useRef(false)
  const inFlight = useRef(false)

  useLayoutEffect(() => {
    if (editing) {
      inputRef.current?.focus()
      const input = inputRef.current
      if (input?.type === 'text') input.setSelectionRange(input.value.length, input.value.length)
    }
  }, [editing])

  function focusAfterSave(direction?: number) {
    const cell = rootRef.current?.closest<HTMLElement>('[data-cell-id]')
    if (cell && direction) {
      const cells = [
        ...(cell.closest('[role="grid"]')?.querySelectorAll<HTMLElement>('[data-cell-id]') ?? []),
      ]
      const next = cells[cells.indexOf(cell) + direction]
      if (next) {
        next.focus()
        next.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
        return
      }
    }
    if (cell) cell.focus()
    else rootRef.current?.querySelector('button')?.focus()
  }

  async function save(restoreFocus = false, direction?: number) {
    if (closing.current || inFlight.current) return
    const next = draft.trim()
    if ((required && !next) || !inputRef.current?.checkValidity()) {
      setError(true)
      inputRef.current?.focus()
      return
    }
    inFlight.current = true
    setSaving(true)
    try {
      if (next !== value) await onSave(next)
      closing.current = true
      setEditing(false)
      if (restoreFocus) queueMicrotask(() => focusAfterSave(direction))
    } catch {
      if (discardOnError) {
        closing.current = true
        setEditing(false)
        return
      }
      setError(true)
      toast.error('Could not save. Your changes are still here—try again.')
      inputRef.current?.focus()
    } finally {
      inFlight.current = false
      setSaving(false)
    }
  }

  return (
    <div ref={rootRef} className="w-full min-w-0">
      {editing ? (
        <div
          className="flex h-6 w-full min-w-0 items-center rounded-sm border border-ink/70 bg-white px-1 -mx-1 focus-within:ring-1 focus-within:ring-ink/20 [[data-cell-id]_&]:border-transparent [[data-cell-id]_&]:focus-within:ring-0"
          aria-busy={saving}
        >
          {prefix && <span className="text-sm text-muted shrink-0">{prefix}</span>}
          <input
            ref={inputRef}
            type={type}
            step={type === 'number' ? 'any' : undefined}
            value={draft}
            aria-label="Edit text"
            aria-invalid={error || undefined}
            required={required}
            readOnly={saving}
            placeholder={placeholder}
            onChange={(e) => {
              setDraft(e.target.value)
              setError(false)
            }}
            onBlur={() => {
              void save()
            }}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing || inFlight.current) return
              if (e.key === 'Escape') {
                e.preventDefault()
                closing.current = true
                setEditing(false)
                queueMicrotask(() => focusAfterSave())
              } else if (e.key === 'Enter') {
                e.preventDefault()
                void save(true)
              } else if (e.key === 'Tab') {
                const cell = rootRef.current?.closest<HTMLElement>('[data-cell-id]')
                const cells = [
                  ...(cell
                    ?.closest('[role="grid"]')
                    ?.querySelectorAll<HTMLElement>('[data-cell-id]') ?? []),
                ]
                const direction = e.shiftKey ? -1 : 1
                if (cell && cells[cells.indexOf(cell) + direction]) {
                  e.preventDefault()
                  void save(true, direction)
                }
              }
            }}
            className={`w-full min-w-0 bg-transparent text-sm leading-5 text-ink outline-none ${className}`}
          />
        </div>
      ) : disabled ? (
        <button
          type="button"
          disabled
          className={`block h-6 w-full truncate py-0.5 text-left text-sm text-muted cursor-not-allowed ${className}`}
          title={disabledHint}
        >
          {displayValue ?? (value || placeholder)}
        </button>
      ) : (
        <button
          data-manage-value=""
          type="button"
          onClick={() => {
            closing.current = false
            setDraft(value)
            setError(false)
            setEditing(true)
          }}
          className={`h-6 text-left w-full truncate text-sm leading-5 hover:bg-warm/50 rounded-sm px-1 -mx-1 py-0.5 cursor-text ${className}`}
          title="Click to edit"
        >
          {displayValue ?? (value || <span className="text-muted">{placeholder}</span>)}
        </button>
      )}
    </div>
  )
}
