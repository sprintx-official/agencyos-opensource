import { Check, ChevronDown } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { cn } from '@/shared/lib/utils'

interface SearchableFilterOption {
  value: string
  label: string
}

interface SearchableFilterSelectProps {
  ariaLabel: string
  value: string
  options: SearchableFilterOption[]
  placeholder: string
  searchPlaceholder: string
  onChange: (value: string) => void
  className?: string
}

export function SearchableFilterSelect({
  ariaLabel,
  value,
  options,
  placeholder,
  searchPlaceholder,
  onChange,
  className,
}: SearchableFilterSelectProps) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const listboxId = useId()
  const selectedLabel = options.find((option) => option.value === value)?.label ?? placeholder
  const allOptions = useMemo(
    () => [{ value: '', label: placeholder }, ...options],
    [options, placeholder],
  )
  const filteredOptions = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase()
    if (!normalizedQuery) return allOptions
    return allOptions.filter((option) => option.label.toLocaleLowerCase().includes(normalizedQuery))
  }, [allOptions, query])

  useEffect(() => {
    if (!open) return

    function closeOnOutsideClick(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false)
        setQuery('')
      }
    }

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      setOpen(false)
      setQuery('')
      triggerRef.current?.focus()
    }

    document.addEventListener('mousedown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    inputRef.current?.focus()

    return () => {
      document.removeEventListener('mousedown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [open])

  function select(nextValue: string) {
    onChange(nextValue)
    setOpen(false)
    setQuery('')
    triggerRef.current?.focus()
  }

  return (
    <div ref={rootRef} className={cn('relative', className)}>
      <button
        ref={triggerRef}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        onClick={() => setOpen((current) => !current)}
        className="flex h-9 w-full items-center justify-between gap-2 rounded-lg border border-border bg-white px-2.5 text-left text-xs text-ink transition-colors hover:border-ink/30 focus:border-ink/40 focus:outline-none focus:ring-1 focus:ring-ink/10 [&_svg]:size-4"
      >
        <span className="truncate">{selectedLabel}</span>
        <ChevronDown
          aria-hidden
          className={cn('shrink-0 transition-transform', open && 'rotate-180')}
        />
      </button>

      {open ? (
        <div
          id={listboxId}
          role="listbox"
          aria-label={ariaLabel}
          className="absolute left-0 top-full z-40 mt-1 w-full min-w-64 overflow-hidden rounded-lg border border-border bg-white shadow-lg"
        >
          <div className="border-b border-border p-2">
            <input
              ref={inputRef}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              className="h-8 w-full rounded-md border border-border bg-white px-2.5 text-xs text-ink placeholder:text-muted focus:border-ink/40 focus:outline-none focus:ring-1 focus:ring-ink/10"
            />
          </div>
          <div className="max-h-64 overflow-y-auto p-1">
            {filteredOptions.length ? (
              filteredOptions.map((option) => {
                const selected = option.value === value
                return (
                  <button
                    key={option.value || '_all'}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    data-value={option.value}
                    onClick={() => select(option.value)}
                    className="flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-xs text-ink transition-colors hover:bg-warm/60 focus:bg-warm/60 focus:outline-none [&_svg]:size-4"
                  >
                    <span className="truncate">{option.label}</span>
                    {selected ? <Check aria-hidden className="shrink-0" /> : null}
                  </button>
                )
              })
            ) : (
              <p className="px-2.5 py-4 text-center text-xs text-muted">No matches</p>
            )}
          </div>
        </div>
      ) : null}
    </div>
  )
}
