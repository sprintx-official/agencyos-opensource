import { useCanManage } from '@/shared/lib/access'
import { useState, useRef, useEffect } from 'react'

interface InlineEditProps {
  value: string
  onSave: (value: string) => void
  className?: string
  inputClassName?: string
  type?: 'text' | 'number'
  disabled?: boolean
}

export function InlineEdit({
  value,
  onSave,
  className = '',
  inputClassName = '',
  type = 'text',
  disabled = false,
}: InlineEditProps) {
  const canManage = useCanManage('')
  const locked = disabled || !canManage
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(value)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (editing) inputRef.current?.focus()
  }, [editing])

  useEffect(() => {
    setDraft(value)
  }, [value])

  function commit() {
    setEditing(false)
    const trimmed = draft.trim()
    if (trimmed && trimmed !== value) onSave(trimmed)
    else setDraft(value)
  }

  if (!editing) {
    return (
      <span
        onClick={locked ? undefined : () => setEditing(true)}
        className={`rounded px-1 -mx-1 transition-colors ${locked ? '' : 'cursor-pointer hover:bg-warm/60'} ${className}`}
        title={locked ? undefined : 'Click to edit'}
      >
        {value}
      </span>
    )
  }

  return (
    <input
      ref={inputRef}
      type={type}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') commit()
        if (e.key === 'Escape') {
          setDraft(value)
          setEditing(false)
        }
      }}
      className={`border border-border rounded px-2 py-0.5 text-sm outline-none focus:border-ink ${inputClassName}`}
    />
  )
}

interface InlineStatusEditProps {
  value: string
  options: Record<string, { label: string; bg: string; text: string }>
  onSave: (value: string) => void
  disabled?: boolean
}

export function InlineStatusEdit({
  value,
  options,
  onSave,
  disabled = false,
}: InlineStatusEditProps) {
  const canManage = useCanManage('')
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  const current = options[value] || { label: value, bg: 'bg-gray-100', text: 'text-gray-600' }

  return (
    <div ref={ref} className="relative inline-block">
      <button
        disabled={disabled || !canManage}
        onClick={() => setOpen(!open)}
        className={`text-[11px] px-2 py-0.5 rounded-full font-medium transition-opacity ${disabled ? 'cursor-default opacity-100' : 'cursor-pointer hover:opacity-80'} ${current.bg} ${current.text}`}
        title={disabled ? undefined : 'Click to change status'}
      >
        {current.label}
      </button>
      {open && (
        <div className="absolute top-full mt-1 left-0 z-50 bg-white border border-border rounded-lg shadow-lg py-1 min-w-[140px]">
          {Object.entries(options).map(([key, opt]) => (
            <button
              data-manage-value="projects"
              key={key}
              onClick={() => {
                if (key !== value) onSave(key)
                setOpen(false)
              }}
              className={`w-full text-left px-3 py-1.5 text-xs hover:bg-warm transition-colors ${key === value ? 'font-medium' : ''}`}
            >
              <span className={`inline-block w-2 h-2 rounded-full mr-2 ${opt.bg}`} />
              {opt.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
