import { useRef, useState } from 'react'
import { accountStatusBadge } from '@/shared/lib/constants'
import { DropdownPopover } from './dropdown-popover'

interface StatusCellProps {
  value: string
  onSave: (value: string) => Promise<void>
}

export function StatusCell({ value, onSave }: StatusCellProps) {
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const badge = accountStatusBadge[value] || accountStatusBadge.PROSPECT

  async function handleChange(status: string) {
    setOpen(false)
    if (status !== value) await onSave(status)
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`text-[11px] px-2.5 py-1 rounded-full font-medium ${badge.bg} ${badge.text} hover:opacity-80 transition-opacity`}
      >
        {badge.label}
      </button>
      <DropdownPopover
        triggerRef={triggerRef}
        open={open}
        onClose={() => setOpen(false)}
        minWidth={140}
      >
        {Object.entries(accountStatusBadge).map(([key, b]) => (
          <button
            key={key}
            type="button"
            onClick={() => handleChange(key)}
            className={`w-full text-left px-3 py-1.5 text-xs hover:bg-warm transition-colors flex items-center gap-2 ${
              key === value ? 'font-semibold' : ''
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${b.bg}`} />
            {b.label}
          </button>
        ))}
      </DropdownPopover>
    </>
  )
}
