import { useRef, useState } from 'react'
import { Link2, MoreHorizontal, type LucideIcon } from 'lucide-react'
import { useClickOutside } from '@/shared/hooks/use-click-outside'

interface EntityDetailMoreMenuProps {
  entityLabel: string
  onCopy: () => void
  onDelete?: () => void
  canDelete?: boolean
  actions?: Array<{ label: string; icon: LucideIcon; onSelect: () => void }>
}

export function EntityDetailMoreMenu({
  entityLabel,
  onCopy,
  onDelete,
  canDelete = false,
  actions = [],
}: EntityDetailMoreMenuProps) {
  const [open, setOpen] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useClickOutside(ref, () => {
    setOpen(false)
    setConfirming(false)
  })

  return (
    <div ref={ref} className="relative ml-auto">
      <button
        type="button"
        aria-label={`More ${entityLabel} actions`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="grid size-8 cursor-pointer place-items-center rounded-lg text-muted transition-colors hover:bg-warm hover:text-ink"
      >
        <MoreHorizontal className="size-4" />
      </button>
      {open ? (
        <div
          role="menu"
          className="absolute right-0 top-full z-50 mt-1.5 min-w-40 rounded-xl border border-border bg-white p-1.5 shadow-xl"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onCopy()
              setOpen(false)
            }}
            className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-ink transition-colors hover:bg-warm"
          >
            <Link2 className="size-3.5" />
            Copy {entityLabel} link
          </button>
          {actions.map((action) => {
            const Icon = action.icon
            return (
              <button
                key={action.label}
                type="button"
                role="menuitem"
                onClick={() => {
                  action.onSelect()
                  setOpen(false)
                }}
                className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-ink transition-colors hover:bg-warm"
              >
                <Icon className="size-3.5" />
                {action.label}
              </button>
            )
          })}
          {canDelete && onDelete ? (
            <button
              data-manage=""
              type="button"
              role="menuitem"
              onClick={() => {
                if (confirming) onDelete()
                else setConfirming(true)
              }}
              className="w-full cursor-pointer rounded-lg px-2 py-1.5 text-left text-xs text-destructive transition-colors hover:bg-destructive-foreground"
            >
              {confirming ? 'Confirm delete' : `Delete ${entityLabel}`}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
