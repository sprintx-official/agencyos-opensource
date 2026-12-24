import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { SelectMenu } from '@/shared/components/select-menu'

interface EditableInfoRowProps {
  label: string
  value: string | number | null
  renderValue?: (value: string | number | null) => ReactNode
  type?: 'text' | 'email' | 'number' | 'select'
  options?: readonly { value: string; label: string; group?: string }[]
  searchableSelect?: boolean
  min?: number
  max?: number
  editable?: boolean
  readOnlyTitle?: string
  validate?: (value: string) => string | null
  onSave: (value: string | number | null) => Promise<void>
}

function inputValue(value: string | number | null) {
  return value == null ? '' : String(value)
}

export function EditableInfoRow({
  label,
  value,
  renderValue,
  type = 'text',
  options = [],
  searchableSelect = false,
  min,
  max,
  editable = true,
  readOnlyTitle,
  validate,
  onSave,
}: EditableInfoRowProps) {
  const [resolvedValue, setResolvedValue] = useState(value)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(inputValue(value))
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const savingRef = useRef(false)

  useEffect(() => {
    setResolvedValue(value)
  }, [value])

  useEffect(() => {
    if (!editable) {
      setEditing(false)
      setError(null)
    }
  }, [editable])

  function beginEditing() {
    setDraft(inputValue(resolvedValue))
    setError(null)
    setEditing(true)
  }

  function cancelEditing() {
    if (savingRef.current) return
    setDraft(inputValue(resolvedValue))
    setError(null)
    setEditing(false)
  }

  async function submit(nextDraft = draft) {
    if (savingRef.current) return
    const trimmed = nextDraft.trim()
    const validationError = validate?.(trimmed) ?? null
    if (validationError) {
      setError(validationError)
      return
    }

    const nextValue = type === 'number' ? (trimmed ? Number(trimmed) : null) : trimmed || null
    if (Object.is(nextValue, resolvedValue)) {
      setEditing(false)
      setError(null)
      return
    }

    savingRef.current = true
    setSaving(true)
    setError(null)
    try {
      await onSave(nextValue)
      setResolvedValue(nextValue)
      setEditing(false)
    } catch {
      return
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Escape') {
      event.preventDefault()
      cancelEditing()
    }
    if (event.key === 'Enter') {
      event.preventDefault()
      void submit()
    }
  }

  const shownValue = renderValue ? (
    renderValue(resolvedValue)
  ) : resolvedValue == null || resolvedValue === '' ? (
    <span className="text-muted/60">—</span>
  ) : (
    resolvedValue
  )
  const rowClass =
    'grid min-h-8 grid-cols-[minmax(5.5rem,0.85fr)_minmax(0,1.15fr)] items-start gap-3 text-sm'
  const labelClass = 'flex min-h-8 items-center text-muted'
  const valueCellClass = 'relative min-w-0'
  const readValueClass =
    'flex min-h-8 w-full items-center rounded-md px-2 py-1 text-left text-ink wrap-break-word'
  const controlClass =
    'min-h-8 w-full rounded-md border border-border bg-surface px-2 py-1 text-left text-sm text-ink outline-none focus:border-accent disabled:cursor-wait disabled:opacity-60'

  return (
    <div data-slot="field-row" className={rowClass}>
      <span className={labelClass}>{label}</span>
      <div data-slot="field-value" className={valueCellClass}>
        {editable && editing ? (
          type === 'select' ? (
            <SelectMenu
              value={draft}
              options={searchableSelect ? options : [{ value: '', label: '—' }, ...options]}
              disabled={saving}
              onChange={(nextValue) => {
                setDraft(nextValue)
                void submit(nextValue)
              }}
              ariaLabel={label}
              placeholder={`Select ${label.toLowerCase()}`}
              searchable={searchableSelect}
              searchPlaceholder={`Search ${label.toLowerCase()}s…`}
              className="w-full"
            />
          ) : (
            <input
              autoFocus
              aria-label={label}
              type={type}
              value={draft}
              min={min}
              max={max}
              step={type === 'number' ? 1 : undefined}
              disabled={saving}
              onChange={(event) => setDraft(event.target.value)}
              onBlur={() => void submit()}
              onKeyDown={handleKeyDown}
              className={controlClass}
            />
          )
        ) : editable ? (
          <button
            data-manage-value="hiring"
            type="button"
            aria-label={`Edit ${label}`}
            onClick={beginEditing}
            className={`${readValueClass} hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent`}
          >
            {shownValue}
          </button>
        ) : (
          <span title={readOnlyTitle} className={readValueClass}>
            {shownValue}
          </span>
        )}
        {editable && editing && saving && (
          <span role="status" className="sr-only">
            Saving
          </span>
        )}
        {editable && editing && error && (
          <span role="alert" className="mt-1 block text-xs text-danger">
            {error}
          </span>
        )}
      </div>
    </div>
  )
}
