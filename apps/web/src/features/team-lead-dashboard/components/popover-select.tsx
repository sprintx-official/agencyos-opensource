import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import { useClickOutside } from '@/shared/hooks/use-click-outside'

export interface PopoverSelectOption {
  id: string
  label: string
  leading?: ReactNode
}

interface PopoverSelectProps {
  value: string
  options: PopoverSelectOption[]
  onChange: (id: string) => void
  ariaLabel: string
  searchable?: boolean
}

export function PopoverSelect({
  value,
  options,
  onChange,
  ariaLabel,
  searchable,
}: PopoverSelectProps) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const ref = useRef<HTMLDivElement>(null)

  useClickOutside(ref, () => setOpen(false))

  useEffect(() => {
    if (!open) return
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  const selected = options.find((o) => o.id === value) ?? options[0]
  const showSearch = searchable ?? options.length > 7

  const q = search.trim().toLowerCase()
  const filtered = q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options

  const select = (id: string) => {
    onChange(id)
    setOpen(false)
    setSearch('')
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label={ariaLabel}
        onClick={() => setOpen((o) => !o)}
        className="inline-flex items-center gap-2 bg-white border border-border rounded-lg px-2.5 py-1.5 text-xs font-medium text-ink hover:border-ink/20 transition-colors max-w-44"
      >
        {selected?.leading}
        <span className="truncate">{selected?.label}</span>
        <ChevronDown size={14} className="text-muted shrink-0" />
      </button>

      {open && (
        <div className="absolute left-0 top-full mt-1 z-30 w-60 bg-white border border-border rounded-xl shadow-lg p-2">
          {showSearch && (
            <input
              type="text"
              autoFocus
              placeholder="Search..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full px-2.5 py-1.5 text-sm border border-border rounded-lg bg-white focus:outline-none focus:border-ink/40 focus:ring-1 focus:ring-ink/10 placeholder:text-muted mb-1"
            />
          )}
          <ul className="max-h-64 overflow-y-auto">
            {filtered.length === 0 && (
              <li className="px-2 py-2 text-xs text-muted italic">No matches.</li>
            )}
            {filtered.map((o) => {
              const active = o.id === value
              return (
                <li key={o.id}>
                  <button
                    type="button"
                    onClick={() => select(o.id)}
                    className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-warm text-left"
                  >
                    {o.leading}
                    <span className="text-sm text-ink truncate flex-1">{o.label}</span>
                    {active && <Check size={13} className="text-ink shrink-0" />}
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </div>
  )
}
