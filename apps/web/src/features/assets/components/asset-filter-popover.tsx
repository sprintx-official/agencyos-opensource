import { useMemo, useRef, useState, type ReactNode } from 'react'
import { Popover } from '@/shared/components/popover/popover'

export interface FilterOption {
  value: string
  label: string
  icon?: ReactNode
}

interface Props {
  label: string
  allLabel: string
  options: FilterOption[]
  value: string | undefined
  onChange: (value: string | undefined) => void
  searchable?: boolean
  searchPlaceholder?: string
}

function ChevronIcon() {
  return (
    <svg
      width="10"
      height="10"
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

export function AssetFilterPopover({
  label,
  allLabel,
  options,
  value,
  onChange,
  searchable,
  searchPlaceholder,
}: Props) {
  const ref = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')

  const selected = options.find((o) => o.value === value)
  const active = value !== undefined

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return options
    return options.filter((o) => o.label.toLowerCase().includes(q))
  }, [options, query])

  const choose = (v: string | undefined) => {
    onChange(v)
    setOpen(false)
    setQuery('')
  }

  return (
    <>
      <div
        className={`inline-flex items-center h-8 rounded-md border transition-colors ${active ? 'bg-ink text-surface border-ink' : 'bg-white border-border text-ink hover:bg-warm'}`}
      >
        <button
          ref={ref}
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="inline-flex items-center gap-1.5 text-xs h-full pl-3 pr-2 cursor-pointer"
        >
          {selected?.icon && (
            <span className="w-3.5 h-3.5 grid place-items-center shrink-0">{selected.icon}</span>
          )}
          <span className="max-w-32 truncate">{selected ? selected.label : label}</span>
          {!active && <ChevronIcon />}
        </button>
        {active && (
          <button
            type="button"
            aria-label={`Clear ${label}`}
            onClick={() => choose(undefined)}
            className="h-full pr-2.5 pl-0.5 text-xs opacity-80 hover:opacity-100 cursor-pointer"
          >
            ✕
          </button>
        )}
      </div>

      <Popover anchorRef={ref} open={open} onClose={() => setOpen(false)} align="start">
        <div className="w-56 bg-white border border-border rounded-lg shadow-lg py-1">
          {searchable && (
            <div className="px-2 pb-1.5 pt-1">
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={searchPlaceholder ?? 'Search…'}
                className="w-full border border-border rounded px-2 py-1 text-xs bg-surface focus:outline-none focus:ring-1 focus:ring-accent"
              />
            </div>
          )}
          <div className="max-h-60 overflow-y-auto">
            <button
              type="button"
              onClick={() => choose(undefined)}
              className={`w-full text-left px-3 py-1.5 text-xs hover:bg-warm cursor-pointer ${!value ? 'font-semibold' : 'text-muted'}`}
            >
              {allLabel}
            </button>
            {filtered.map((o) => (
              <button
                key={o.value}
                type="button"
                onClick={() => choose(o.value)}
                className={`w-full text-left px-3 py-1.5 text-xs hover:bg-warm flex items-center gap-2 cursor-pointer ${o.value === value ? 'font-semibold' : ''}`}
              >
                {o.icon && (
                  <span className="w-3.5 h-3.5 grid place-items-center shrink-0 text-muted">
                    {o.icon}
                  </span>
                )}
                <span className="truncate">{o.label}</span>
                {o.value === value && <span className="ml-auto text-accent">✓</span>}
              </button>
            ))}
            {filtered.length === 0 && (
              <div className="px-3 py-2 text-xs text-muted">No matches</div>
            )}
          </div>
        </div>
      </Popover>
    </>
  )
}
