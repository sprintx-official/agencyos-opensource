import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'

export interface MultiSelectOption<T extends string = string> {
  value: T
  label: string
}

interface MultiSelectPopoverProps<T extends string = string> {
  options: MultiSelectOption<T>[]
  selectedValues: T[]
  onChange: (values: T[]) => void
  placeholder: string
  triggerLabel?: string
  searchable?: boolean
  renderOption?: (option: MultiSelectOption<T>, isSelected: boolean) => ReactNode
}

export function MultiSelectPopover<T extends string = string>({
  options,
  selectedValues,
  onChange,
  placeholder,
  triggerLabel,
  searchable = false,
  renderOption,
}: MultiSelectPopoverProps<T>) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDoc = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  useEffect(() => {
    if (!open) setQuery('')
  }, [open])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return options
    return options.filter((o) => o.label.toLowerCase().includes(q))
  }, [options, query])

  const toggle = (value: T) => {
    const next = selectedValues.includes(value)
      ? selectedValues.filter((v) => v !== value)
      : [...selectedValues, value]
    onChange(next)
  }

  const selectedCount = selectedValues.length
  const label = triggerLabel ?? placeholder

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`w-full flex items-center justify-between gap-2 px-3 py-1.5 text-sm border rounded-lg bg-white transition-colors ${
          selectedCount > 0
            ? 'border-ink/30 text-ink'
            : 'border-border text-muted hover:text-ink hover:border-ink/30'
        }`}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className="truncate text-left flex-1">{label}</span>
        {selectedCount > 0 && (
          <span className="text-[10px] font-semibold bg-accent text-white rounded-full px-1.5 py-0.5 leading-none">
            {selectedCount}
          </span>
        )}
        <svg
          className={`w-3.5 h-3.5 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {open && (
        <div className="absolute z-30 mt-1 w-[min(92vw,300px)] bg-white border border-border rounded-lg shadow-lg overflow-hidden">
          {searchable && (
            <div className="p-2 border-b border-border">
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search…"
                autoFocus
                className="w-full px-2 py-1 text-sm border border-border rounded focus:outline-none focus:border-ink/40"
              />
            </div>
          )}

          <div className="max-h-64 overflow-y-auto py-1">
            {options.length === 0 ? (
              <p className="px-3 py-4 text-xs text-muted text-center">No options available</p>
            ) : filtered.length === 0 ? (
              <p className="px-3 py-4 text-xs text-muted text-center">No matches</p>
            ) : (
              filtered.map((option) => {
                const isSelected = selectedValues.includes(option.value)
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => toggle(option.value)}
                    className="w-full flex items-center gap-2 px-3 py-1.5 text-sm text-left hover:bg-gray-50 transition-colors"
                  >
                    <span
                      className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                        isSelected ? 'bg-accent border-accent' : 'border-gray-300'
                      }`}
                    >
                      {isSelected && (
                        <svg
                          className="w-3 h-3 text-white"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth={3}
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                        </svg>
                      )}
                    </span>
                    <span className="flex-1 min-w-0">
                      {renderOption ? renderOption(option, isSelected) : option.label}
                    </span>
                  </button>
                )
              })
            )}
          </div>

          {selectedCount > 0 && (
            <div className="border-t border-border p-2">
              <button
                type="button"
                onClick={() => onChange([])}
                className="w-full text-xs text-muted hover:text-ink py-1 transition-colors"
              >
                Clear selection
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
