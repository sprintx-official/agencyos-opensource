import { useRef, useState } from 'react'
import { Popover } from '@/shared/components/popover/popover'

interface SortOption<T extends string> {
  value: T
  label: string
}

interface Props<T extends string> {
  value: T
  options: SortOption<T>[]
  onChange: (value: T) => void
}

function SortIcon() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3 6h10M3 12h7M3 18h4" />
      <path d="M17 5v14M17 19l3-3M17 19l-3-3" />
    </svg>
  )
}

export function HiringSortPopover<T extends string>({ value, options, onChange }: Props<T>) {
  const ref = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const selected = options.find((o) => o.value === value)

  return (
    <>
      <button
        ref={ref}
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="inline-flex items-center gap-1.5 h-9 rounded-md border border-border bg-white text-ink hover:bg-warm text-xs pl-2.5 pr-3 cursor-pointer"
      >
        <span className="text-muted">
          <SortIcon />
        </span>
        <span className="max-w-40 truncate">Sort: {selected?.label ?? ''}</span>
      </button>

      <Popover anchorRef={ref} open={open} onClose={() => setOpen(false)} align="end">
        <div className="w-52 bg-white border border-border rounded-lg shadow-lg py-1">
          {options.map((o) => (
            <button
              key={o.value}
              type="button"
              onClick={() => {
                onChange(o.value)
                setOpen(false)
              }}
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
