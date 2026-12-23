import { useRef, useState } from 'react'
import { DropdownPopover } from './dropdown-popover'

export interface SelectOption {
  value: string
  label: string
  badgeBg?: string
  badgeText?: string
}

interface SelectCellProps {
  value: string | null
  options: SelectOption[]
  placeholder?: string
  allowClear?: boolean
  onChange: (value: string | null) => Promise<void>
  renderTrigger?: (selected: SelectOption | null) => React.ReactNode
  disabled?: boolean
  disabledHint?: string
  truncate?: boolean
}

export function SelectCell({
  value,
  options,
  placeholder = '—',
  allowClear = true,
  onChange,
  renderTrigger,
  disabled,
  disabledHint,
  truncate = true,
}: SelectCellProps) {
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const selected = options.find((o) => o.value === value) ?? null

  async function handlePick(next: string | null) {
    setOpen(false)
    if (next !== value) await onChange(next)
  }

  if (disabled) {
    return (
      <span
        className="block w-full truncate text-sm text-muted/60 px-1 -mx-1 py-0.5 cursor-not-allowed"
        title={disabledHint}
      >
        {selected?.label ?? '—'}
      </span>
    )
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`text-left text-sm hover:bg-warm/50 rounded px-1 -mx-1 py-0.5 transition-colors cursor-pointer ${
          truncate ? 'w-full truncate' : 'w-auto whitespace-nowrap'
        }`}
      >
        {renderTrigger ? (
          renderTrigger(selected)
        ) : selected ? (
          selected.badgeBg ? (
            <span
              className={`text-[11px] px-2 py-0.5 rounded font-medium ${selected.badgeBg} ${selected.badgeText ?? ''}`}
            >
              {selected.label}
            </span>
          ) : (
            <span className="text-sm">{selected.label}</span>
          )
        ) : (
          <span className="text-[11px] text-muted">{placeholder}</span>
        )}
      </button>
      <DropdownPopover
        triggerRef={triggerRef}
        open={open}
        onClose={() => setOpen(false)}
        minWidth={160}
      >
        {allowClear && (
          <button
            type="button"
            onClick={() => handlePick(null)}
            className={`w-full text-left px-3 py-1.5 text-xs hover:bg-warm transition-colors ${
              value === null ? 'font-semibold' : ''
            }`}
          >
            <span className="text-muted">— None</span>
          </button>
        )}
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            onClick={() => handlePick(o.value)}
            className={`w-full text-left px-3 py-1.5 text-xs hover:bg-warm transition-colors ${
              value === o.value ? 'font-semibold' : ''
            }`}
          >
            {o.label}
          </button>
        ))}
      </DropdownPopover>
    </>
  )
}
