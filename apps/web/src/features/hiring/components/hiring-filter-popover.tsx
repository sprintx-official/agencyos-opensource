import { useRef, useState } from 'react'
import { Popover } from '@/shared/components/popover/popover'

interface FilterOption {
  value: string
  label: string
}

interface Props {
  label: string
  allLabel: string
  options: FilterOption[]
  value: string | undefined
  onChange: (value: string | undefined) => void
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

export function HiringFilterPopover({ label, allLabel, options, value, onChange }: Props) {
  const ref = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const selected = options.find((o) => o.value === value)
  const active = value !== undefined

  const choose = (v: string | undefined) => {
    onChange(v)
    setOpen(false)
  }

  return (
    <>
      <div
        className={`inline-flex items-center h-9 rounded-md border transition-colors ${
          active
            ? 'bg-ink text-surface border-ink'
            : 'bg-white border-border text-ink hover:bg-warm'
        }`}
      >
        <button
          ref={ref}
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="inline-flex items-center gap-1.5 text-xs h-full pl-3 pr-2 cursor-pointer"
        >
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
        <div className="w-48 bg-white border border-border rounded-lg shadow-lg py-1">
          <button
            type="button"
            onClick={() => choose(undefined)}
            className={`w-full text-left px-3 py-1.5 text-xs hover:bg-warm cursor-pointer ${
              !value ? 'font-semibold' : 'text-muted'
            }`}
          >
            {allLabel}
          </button>
          {options.map((o) => (
            <button
              key={o.value}
              type="button"
              onClick={() => choose(o.value)}
              className={`w-full text-left px-3 py-1.5 text-xs hover:bg-warm flex items-center gap-2 cursor-pointer ${
                o.value === value ? 'font-semibold' : ''
              }`}
            >
              <span className="truncate">{o.label}</span>
              {o.value === value && <span className="ml-auto text-accent">✓</span>}
            </button>
          ))}
        </div>
      </Popover>
    </>
  )
}
