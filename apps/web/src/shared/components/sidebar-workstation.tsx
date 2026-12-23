import { useCallback, useEffect, useRef, useState } from 'react'
import { useModalPortal } from '@/shared/components/modal'
import { Link } from 'react-router'

export const WORKSTATION_PATHS = ['/tasks', '/projects', '/docs', '/files', '/blockers']
export const WORKSTATION_ROLES = ['OWNER', 'BD', 'BD_MANAGER', 'BD_INTERN', 'HR']

const CLOSE_DELAY_MS = 150
const FLYOUT_ROW_HEIGHT = 36

interface WorkstationItem {
  label: string
  path: string
  icon: React.ReactNode
}

interface SidebarWorkstationProps {
  items: WorkstationItem[]
  collapsed: boolean
  rowClass: (isActive: boolean) => string
  isPathActive: (path: string) => boolean
  showUnreadDot: boolean
  label?: string
  testId?: string
  onNavigate?: () => void
}

const workstationIcon = (
  <svg
    className="w-4 h-4 flex-shrink-0"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.7"
    strokeLinecap="round"
    strokeLinejoin="round"
    viewBox="0 0 24 24"
  >
    <path d="M12 2 2 7l10 5 10-5-10-5Z" />
    <path d="m2 12 10 5 10-5" />
    <path d="m2 17 10 5 10-5" />
  </svg>
)

export function SidebarWorkstation({
  items,
  collapsed,
  rowClass,
  isPathActive,
  showUnreadDot,
  label = 'WorkStation',
  testId = 'sidebar-workstation',
  onNavigate,
}: SidebarWorkstationProps) {
  const createPortal = useModalPortal(() => {
    setOpen(false)
  })
  const [open, setOpen] = useState(false)
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null)
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const rowRef = useRef<HTMLButtonElement | null>(null)

  const cancelClose = useCallback(() => {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current)
  }, [])

  const openFlyout = useCallback(() => {
    cancelClose()
    const rect = rowRef.current?.getBoundingClientRect()
    if (rect) {
      const height = items.length * FLYOUT_ROW_HEIGHT + 12
      setPosition({
        top: Math.max(8, Math.min(rect.top - 6, window.innerHeight - height - 8)),
        left: rect.right + 8,
      })
    }
    setOpen(true)
  }, [cancelClose, items.length])

  const scheduleClose = useCallback(() => {
    cancelClose()
    closeTimerRef.current = setTimeout(() => setOpen(false), CLOSE_DELAY_MS)
  }, [cancelClose])

  const closeNow = useCallback(() => {
    cancelClose()
    setOpen(false)
  }, [cancelClose])

  useEffect(() => {
    if (!open) return
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  useEffect(
    () => () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current)
    },
    [],
  )

  const groupActive = items.some((item) => isPathActive(item.path))

  return (
    <div
      onMouseEnter={openFlyout}
      onMouseLeave={scheduleClose}
      onFocus={openFlyout}
      onBlur={scheduleClose}
    >
      <button
        ref={rowRef}
        type="button"
        data-testid={testId}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => (open ? closeNow() : openFlyout())}
        className={`${rowClass(groupActive)} w-full text-left`}
      >
        <span className="relative inline-flex">
          {workstationIcon}
          {showUnreadDot && (
            <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-red-500" />
          )}
        </span>
        {!collapsed && <span className="min-w-0 flex-1 truncate">{label}</span>}
        {!collapsed && (
          <svg
            className="w-3.5 h-3.5 flex-shrink-0 text-muted"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
            viewBox="0 0 24 24"
          >
            <path d="m9 18 6-6-6-6" />
          </svg>
        )}
      </button>

      {open &&
        position &&
        createPortal(
          <div
            data-testid="workstation-flyout"
            onMouseEnter={cancelClose}
            onMouseLeave={scheduleClose}
            style={{ position: 'fixed', top: position.top, left: position.left }}
            className="z-[9999] w-52 rounded-xl border border-border bg-white shadow-lg p-1.5 flex flex-col gap-0.5"
          >
            {items.map((item) => {
              const active = isPathActive(item.path)
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={() => {
                    closeNow()
                    onNavigate?.()
                  }}
                  className={`flex items-center gap-2.5 rounded-md px-3 py-2 text-sm transition-colors ${
                    active ? 'bg-warm text-ink font-medium' : 'text-muted hover:bg-warm'
                  }`}
                >
                  {item.icon}
                  {item.label}
                </Link>
              )
            })}
          </div>,
          document.body,
        )}
    </div>
  )
}
