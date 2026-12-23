import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { useAuthStore } from '@/shared/lib/auth'
import { logoutSession } from '@/shared/lib/api'
import { unsubscribeFromPush } from '@/shared/lib/push-subscription'
import { NotificationBell } from '@/shared/components/notification-bell'
import { UserAvatar } from '@/shared/components/user-avatar'

const NAV: { label: string; path: string; icon: ReactNode }[] = [
  {
    label: 'Tasks',
    path: '/tasks',
    icon: (
      <svg
        className="w-4 h-4 flex-shrink-0"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        viewBox="0 0 24 24"
      >
        <polyline points="9 11 12 14 22 4" />
        <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
      </svg>
    ),
  },
  {
    label: 'Vault',
    path: '/vault',
    icon: (
      <svg
        className="w-4 h-4 flex-shrink-0"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        viewBox="0 0 24 24"
      >
        <rect x="3" y="11" width="18" height="11" rx="2" />
        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
      </svg>
    ),
  },
  {
    label: 'Blockers',
    path: '/blockers',
    icon: (
      <svg
        className="w-4 h-4 flex-shrink-0"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        viewBox="0 0 24 24"
      >
        <polygon points="7.86 2 16.14 2 22 7.86 22 16.14 16.14 22 7.86 22 2 16.14 2 7.86 7.86 2" />
        <path d="M12 8v4M12 16h.01" />
      </svg>
    ),
  },
  {
    label: 'Files',
    path: '/files',
    icon: (
      <svg
        className="w-4 h-4 flex-shrink-0"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        viewBox="0 0 24 24"
      >
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6Z" />
        <polyline points="14 2 14 8 20 8" />
      </svg>
    ),
  },
  {
    label: 'Docs',
    path: '/docs',
    icon: (
      <svg
        className="w-4 h-4 flex-shrink-0"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        viewBox="0 0 24 24"
      >
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6Z" />
        <polyline points="14 2 14 8 20 8" />
        <line x1="16" y1="13" x2="8" y2="13" />
        <line x1="16" y1="17" x2="8" y2="17" />
        <line x1="10" y1="9" x2="8" y2="9" />
      </svg>
    ),
  },
]

interface ClientSidebarProps {
  collapsed: boolean
  onToggle: () => void
}

export function ClientSidebar({ collapsed, onToggle }: ClientSidebarProps) {
  const { pathname } = useLocation()
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)
  const navigate = useNavigate()

  const handleLogout = async () => {
    try {
      await unsubscribeFromPush()
      await logoutSession()
    } catch {
      // local logout still proceeds
    }
    logout()
    window.location.href = '/login'
  }

  const linkClass = (active: boolean) =>
    `sidebar-link flex items-center rounded-md text-sm transition-colors focus-visible:ring-2 focus-visible:ring-accent/50 focus-visible:outline-none ${
      collapsed
        ? `justify-center p-2 ${active ? 'bg-warm text-ink' : 'text-muted hover:bg-warm'}`
        : `gap-2.5 px-3 py-2 ${active ? 'bg-warm text-ink font-medium' : 'text-muted hover:bg-warm'}`
    }`

  return (
    <aside
      className={`h-full flex-shrink-0 flex flex-col border-r border-border bg-surface transition-[width] duration-200 ease-in-out ${
        collapsed ? 'w-[60px]' : 'w-60'
      }`}
    >
      <div
        className={`border-b border-border flex items-center ${
          collapsed ? 'px-2 pt-4 pb-3 justify-center' : 'px-5 pt-6 pb-4 justify-between'
        }`}
      >
        {collapsed ? (
          <button
            onClick={onToggle}
            className="w-10 h-10 rounded-lg flex items-center justify-center select-none hover:bg-warm transition-colors"
            aria-label="Expand sidebar"
          >
            <img src="/os-logo.svg" alt="AgencyOS" className="w-9 h-9 object-contain" />
          </button>
        ) : (
          <>
            <div className="flex items-center gap-2">
              <img src="/os-logo.svg" alt="AgencyOS" className="h-7 w-auto object-contain" />
              <span className="text-lg font-bold tracking-tight text-ink">AgencyOS</span>
            </div>
            <button
              onClick={onToggle}
              className="p-1.5 rounded-md text-muted hover:text-ink hover:bg-warm transition-colors"
              title="Collapse sidebar"
              aria-label="Collapse sidebar"
            >
              <svg
                className="w-4 h-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                viewBox="0 0 24 24"
              >
                <path d="M11 19l-7-7 7-7M4 12h16" />
              </svg>
            </button>
          </>
        )}
      </div>

      <nav
        className={`flex-1 overflow-y-auto space-y-px ${
          collapsed ? 'px-1.5 py-2' : 'px-3 py-3 space-y-0.5'
        }`}
      >
        {NAV.map((item) => {
          const active = pathname === item.path || pathname.startsWith(item.path + '/')
          return (
            <Link
              key={item.path}
              to={item.path}
              data-tip={collapsed ? item.label : undefined}
              className={linkClass(active)}
            >
              {item.icon}
              {!collapsed && item.label}
            </Link>
          )
        })}
      </nav>

      <div
        className={`border-t border-border flex ${
          collapsed ? 'flex-col items-center px-2 py-2.5 gap-2' : 'items-center px-4 py-4 gap-2'
        }`}
      >
        {user && (
          <>
            {collapsed && <NotificationBell />}
            <ClientUserMenu
              user={user}
              collapsed={collapsed}
              onLogout={handleLogout}
              onSettings={() => navigate('/me')}
            />
            {!collapsed && <NotificationBell />}
          </>
        )}
      </div>
    </aside>
  )
}

interface ClientUserMenuProps {
  user: { id: string; firstName: string; lastName: string; avatarUrl?: string | null }
  collapsed: boolean
  onSettings: () => void
  onLogout: () => void | Promise<void>
}

function ClientUserMenu({ user, collapsed, onSettings, onLogout }: ClientUserMenuProps) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const fullName = `${user.firstName} ${user.lastName}`.trim()

  useEffect(() => {
    if (!open) return
    function onMouseDown(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onMouseDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onMouseDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  return (
    <div ref={ref} className={`relative ${collapsed ? '' : 'flex-1 min-w-0'}`}>
      <button
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        data-tip={collapsed ? fullName : undefined}
        className={
          collapsed
            ? 'sidebar-link rounded-full flex-shrink-0'
            : 'flex items-center gap-3 w-full min-w-0 rounded-md px-1 py-1 -mx-1 hover:bg-warm transition-colors'
        }
      >
        <UserAvatar name={fullName} src={user.avatarUrl} userId={user.id} size="md" />
        {!collapsed && (
          <div className="min-w-0 flex-1 text-left">
            <p className="text-sm font-medium text-ink truncate leading-tight">{fullName}</p>
            <p className="text-xs text-muted leading-tight">Client</p>
          </div>
        )}
      </button>

      {open && (
        <div
          role="menu"
          className={`absolute z-50 bottom-full mb-2 ${
            collapsed ? 'left-full ml-2' : 'left-0 right-0'
          } bg-white border border-border rounded-lg shadow-lg py-1 min-w-[180px]`}
        >
          <button
            role="menuitem"
            onClick={() => {
              setOpen(false)
              onSettings()
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-ink hover:bg-warm transition-colors"
          >
            <svg
              className="w-4 h-4 text-muted"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              viewBox="0 0 24 24"
            >
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
            </svg>
            Settings
          </button>
          <button
            role="menuitem"
            onClick={() => {
              setOpen(false)
              void onLogout()
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-ink hover:bg-warm transition-colors"
          >
            <svg
              className="w-4 h-4 text-muted"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              viewBox="0 0 24 24"
            >
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
            </svg>
            Sign out
          </button>
        </div>
      )}
    </div>
  )
}
