import { Fragment, useMemo, useRef, useState } from 'react'
import { Popover } from '@/shared/components/popover/popover'

interface SelectOption<T extends string> {
  value: T
  label: string
  group?: string
}

interface Props<T extends string> {
  value: T
  options: readonly SelectOption<T>[]
  onChange: (value: T) => void
  ariaLabel?: string
  placeholder?: string
  disabled?: boolean
  invalid?: boolean
  className?: string
  searchable?: boolean
  searchPlaceholder?: string
  id?: string
  required?: boolean
}

function ChevronIcon() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 12 12"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polyline points="3 4.5 6 7.5 9 4.5" />
    </svg>
  )
}

export function SelectMenu<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
  placeholder,
  disabled = false,
  invalid = false,
  className = '',
  searchable = false,
  searchPlaceholder = 'Search options…',
  id,
  required = false,
}: Props<T>) {
  const ref = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const selected = options.find((o) => o.value === value)
  const filteredOptions = useMemo(() => {
    const normalized = query.trim().toLowerCase()
    if (!normalized) return options
    return options.filter((option) => option.label.toLowerCase().includes(normalized))
  }, [options, query])

  const close = () => {
    setOpen(false)
    setQuery('')
  }

  return (
    <>
      {required && (
        <input
          tabIndex={-1}
          aria-hidden
          required
          value={value}
          onChange={() => {}}
          onFocus={() => ref.current?.focus()}
          className="absolute h-0 w-0 opacity-0 pointer-events-none"
        />
      )}
      <button
        ref={ref}
        id={id}
        type="button"
        aria-label={ariaLabel}
        aria-required={required || undefined}
        disabled={disabled}
        onClick={() => {
          if (disabled) return
          if (open) close()
          else setOpen(true)
        }}
        className={`inline-flex items-center justify-between gap-2 min-w-40 rounded-lg border bg-surface px-3.5 py-2.5 text-sm text-ink focus:outline-none focus:ring-2 transition-colors ${
          invalid ? 'border-red-400 focus:ring-red-300' : 'border-border focus:ring-ink/20'
        } ${disabled ? 'opacity-50 cursor-not-allowed' : 'hover:border-ink/40 cursor-pointer'} ${className}`}
      >
        <span className={`min-w-0 truncate ${selected ? '' : 'text-muted'}`}>
          {selected?.label ?? placeholder ?? ''}
        </span>
        <span className="text-muted shrink-0">
          <ChevronIcon />
        </span>
      </button>

      <Popover anchorRef={ref} open={open} onClose={close} align="start">
        <div className="min-w-40 max-w-[min(28rem,calc(100vw-2rem))] bg-white border border-border rounded-lg shadow-lg py-1">
          {searchable && (
            <div className="px-2 pb-1">
              <input
                autoFocus
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                aria-label={`${ariaLabel ?? 'Options'} search`}
                placeholder={searchPlaceholder}
                className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink outline-none focus:ring-2 focus:ring-ink/20"
              />
            </div>
          )}
          <div className="max-h-72 overflow-y-auto">
            {filteredOptions.map((o, index) => (
              <Fragment key={o.value}>
                {o.group && o.group !== filteredOptions[index - 1]?.group && (
                  <div className="px-3 pt-2 pb-1 text-[11px] font-semibold uppercase tracking-wide text-muted">
                    {o.group}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onChange(o.value)
                    close()
                  }}
                  className={`w-full text-left px-3 py-1.5 text-sm hover:bg-warm flex items-center gap-2 cursor-pointer ${
                    o.value === value ? 'font-semibold' : ''
                  }`}
                >
                  <span className="truncate">{o.label}</span>
                  {o.value === value && <span className="ml-auto text-accent">✓</span>}
                </button>
              </Fragment>
            ))}
            {filteredOptions.length === 0 && (
              <div className="px-3 py-6 text-center text-sm text-muted">No options found</div>
            )}
          </div>
        </div>
      </Popover>
    </>
  )
}
