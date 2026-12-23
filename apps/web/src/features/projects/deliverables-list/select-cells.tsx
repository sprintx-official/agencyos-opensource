import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useModalPortal } from '@/shared/components/modal'
import { UserSelect, type UserSelectValue } from '@/shared/components/user-select'

type SaveFn<T> = (value: T) => Promise<void> | void

interface DropdownPopoverProps {
  triggerRef: React.RefObject<HTMLElement | null>
  open: boolean
  onClose: () => void
  children: React.ReactNode
  minWidth?: number
}

function DropdownPopover({ triggerRef, open, onClose, children, minWidth }: DropdownPopoverProps) {
  const createPortal = useModalPortal(() => {
    onClose()
  })
  const [pos, setPos] = useState({ top: 0, left: 0, width: 0 })
  useLayoutEffect(() => {
    if (!open || !triggerRef.current) return
    const rect = triggerRef.current.getBoundingClientRect()
    setPos({ top: rect.bottom + 4, left: rect.left, width: rect.width })
  }, [open, triggerRef])
  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
        triggerRef.current?.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [open, onClose, triggerRef])
  if (!open) return null
  const left = Math.min(pos.left, window.innerWidth - (minWidth ?? pos.width) - 8)
  const top = Math.min(pos.top, window.innerHeight - 280)
  return createPortal(
    <>
      <div className="fixed inset-0 z-[60]" onClick={onClose} />
      <div
        className="fixed z-[61] bg-white border border-border rounded-lg shadow-lg py-1 max-h-60 overflow-y-auto"
        style={{ top, left, width: minWidth ?? pos.width }}
      >
        {children}
      </div>
    </>,
    document.body,
  )
}

export interface SelectOption {
  value: string
  label: string
  badgeBg?: string
  badgeText?: string
}

export function SelectCell({
  value,
  options,
  onSave,
  allowClear = false,
  placeholder = '—',
}: {
  value: string | null
  options: SelectOption[]
  onSave: SaveFn<string | null>
  allowClear?: boolean
  placeholder?: string
}) {
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const selected = options.find((o) => o.value === value) ?? null

  async function pick(next: string | null) {
    setOpen(false)
    if (next !== value) await onSave(next)
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="text-left w-full truncate text-sm hover:bg-warm/50 rounded px-1 -mx-1 py-0.5 transition-colors cursor-pointer"
      >
        {selected ? (
          selected.badgeBg ? (
            <span
              className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${selected.badgeBg} ${selected.badgeText ?? ''}`}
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
            onClick={() => pick(null)}
            className={`w-full text-left px-3 py-1.5 text-xs hover:bg-warm transition-colors ${value === null ? 'font-semibold' : ''}`}
          >
            <span className="text-muted">— None</span>
          </button>
        )}
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            onClick={() => pick(o.value)}
            className={`w-full text-left px-3 py-1.5 text-xs hover:bg-warm transition-colors flex items-center gap-2 ${value === o.value ? 'font-semibold' : ''}`}
          >
            {o.badgeBg && <span className={`w-2 h-2 rounded-full ${o.badgeBg}`} />}
            {o.label}
          </button>
        ))}
      </DropdownPopover>
    </>
  )
}

export function UserSelectCell({
  value,
  getUsers,
  onSave,
}: {
  value: { id: string; firstName: string; lastName: string; avatarUrl?: string | null } | null
  getUsers: () => UserSelectValue[]
  onSave: SaveFn<string | null>
}) {
  return <UserSelect value={value} getUsers={getUsers} onChange={onSave} />
}
