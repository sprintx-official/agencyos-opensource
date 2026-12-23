import { useRef, useState, type KeyboardEvent } from 'react'
import { Popover } from '@/shared/components/popover'
import { CheckIcon, ChevronIcon } from './share-dialog-icons'
import type { RoleOption } from './share-dialog-types'

interface ShareRoleMenuProps {
  value: string
  options: RoleOption[]
  onChange: (value: string) => void
  ariaLabel: string
  readOnly?: boolean
  quiet?: boolean
}

export function ShareRoleMenu({
  value,
  options,
  onChange,
  ariaLabel,
  readOnly,
  quiet,
}: ShareRoleMenuProps) {
  const [open, setOpen] = useState(false)
  const anchorRef = useRef<HTMLButtonElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const wasOpen = useRef(false)
  const label = options.find((o) => o.value === value)?.label ?? 'Set role'

  if (readOnly) {
    return (
      <span aria-label={ariaLabel} className="shrink-0 px-2 text-xs font-medium text-muted/70">
        {label}
      </span>
    )
  }

  function focusItem(delta: number) {
    const items = [...(listRef.current?.querySelectorAll<HTMLButtonElement>('button') ?? [])]
    const index = items.indexOf(document.activeElement as HTMLButtonElement)
    items[(index + delta + items.length) % items.length]?.focus()
  }

  function handleListKey(e: KeyboardEvent) {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      focusItem(1)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      focusItem(-1)
    }
  }

  function openMenu() {
    setOpen(true)
    requestAnimationFrame(() =>
      listRef.current?.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus(),
    )
  }

  return (
    <>
      <button
        ref={anchorRef}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="menu"
        aria-expanded={open}
        onPointerDown={() => (wasOpen.current = open)}
        onClick={() => {
          if (wasOpen.current) setOpen(false)
          else openMenu()
          wasOpen.current = false
        }}
        className={`flex h-6 shrink-0 cursor-pointer items-center gap-1 rounded-md border px-2 text-xs font-medium transition-colors hover:bg-black/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40 ${
          quiet
            ? 'border-transparent text-muted/80 group-hover:border-border'
            : 'border-border bg-white text-muted'
        } ${open ? 'bg-black/[0.06]' : ''}`}
      >
        {label}
        <ChevronIcon />
      </button>
      <Popover
        anchorRef={anchorRef}
        open={open}
        onClose={() => setOpen(false)}
        align="end"
        offset={4}
      >
        <div
          ref={listRef}
          role="menu"
          onKeyDown={handleListKey}
          className="min-w-44 rounded-[10px] border border-border bg-white p-1 shadow-[0_5px_10px_rgba(0,0,0,0.12)]"
        >
          {options.map((option) => {
            const active = option.value === value
            return (
              <button
                key={option.value}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                onClick={() => {
                  setOpen(false)
                  if (!active) onChange(option.value)
                  anchorRef.current?.focus()
                }}
                className="flex h-8 w-full cursor-pointer items-center justify-between gap-3 rounded-md px-2 text-left text-sm text-ink hover:bg-black/[0.06] focus-visible:bg-black/[0.06] focus-visible:outline-none"
              >
                <span className={active ? 'font-medium' : ''}>{option.label}</span>
                {active && <CheckIcon />}
              </button>
            )
          })}
        </div>
      </Popover>
    </>
  )
}
