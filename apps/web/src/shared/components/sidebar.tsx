import { useEffect, useRef, useState } from 'react'
import { isBdEquivalent, type UserRole } from '@agencyos/types'
import { useAuthStore } from '@/shared/lib/auth'
import { useCanManage } from '@/shared/lib/access'
import { logoutSession } from '@/shared/lib/api'
import { unsubscribeFromPush } from '@/shared/lib/push-subscription'
import { NotificationBell } from './notification-bell'
import { UserAvatar } from './user-avatar'
import { SidebarNav, roleLabel } from './sidebar-nav'
import { SidebarDuty } from '@/features/attendance/components/sidebar-duty'
import { HideFinanceDialog } from './hide-finance-dialog'
import { useNavigate } from 'react-router'
import { useIsUserOnline } from '@/shared/lib/presence-store'
import { useHuddleStore } from '@/features/calls/store/huddle-store'

export { navItems, adminItems, roleLabel } from './sidebar-nav'

export function Sidebar({
  collapsed,
  onToggle,
  onNavigate,
}: {
  collapsed?: boolean
  onToggle?: () => void
  onNavigate?: () => void
}) {
  const user = useAuthStore((s) => s.user)
  // Without a custom role this is always true.
  const mayCheckIn = useCanManage('attendance')
  const logout = useAuthStore((s) => s.logout)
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

  return (
    <aside
      className={`sidebar-dark h-full flex-shrink-0 flex flex-col border-r border-border bg-surface transition-[width] duration-200 ease-in-out ${
        collapsed ? 'w-[60px]' : 'w-60'
      }`}
    >
      {/* Header */}
      <div
        className={`border-b border-border flex items-center ${collapsed ? 'px-2 pt-4 pb-3 justify-center' : 'px-5 pt-6 pb-4 justify-between'}`}
      >
        {collapsed ? (
          <button
            onClick={onToggle}
            className="w-10 h-10 rounded-lg flex items-center justify-center select-none hover:bg-warm transition-colors"
            aria-label="Expand sidebar"
          >
            <img src="/os-logo.svg" alt="AgencyOS" className="w-9 h-9 object-contain invert" />
          </button>
        ) : (
          <>
            <div className="flex items-center gap-2">
              <img src="/os-logo.svg" alt="AgencyOS" className="h-7 w-auto object-contain invert" />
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

      <SidebarNav userRole={user?.role} collapsed={collapsed ?? false} onNavigate={onNavigate} />

      {user && user.role !== 'OWNER' && mayCheckIn && (
        <SidebarDuty collapsed={collapsed ?? false} />
      )}

      {/* User footer */}
      <div
        className={`border-t border-border flex ${collapsed ? 'flex-col items-center px-2 py-2.5 gap-2' : 'items-center px-4 py-4 gap-2'}`}
      >
        {user && (
          <>
            {collapsed && <NotificationBell />}
            <UserMenu user={user} collapsed={collapsed ?? false} onLogout={handleLogout} />
            {!collapsed && <NotificationBell />}
          </>
        )}
      </div>
    </aside>
  )
}

function UserMenu({
  user,
  collapsed,
  onLogout,
}: {
  user: {
    id: string
    firstName: string
    lastName: string
    avatarUrl?: string | null
    role: UserRole
    accessRole?: { name: string } | null
  }
  collapsed: boolean
  onLogout: () => void | Promise<void>
}) {
  const isOnline = useIsUserOnline(user.id)
  const isInHuddle = useHuddleStore((s) => s.active !== null || s.huddleWindow !== null)
  const [open, setOpen] = useState(false)
  const [hideFinanceOpen, setHideFinanceOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()
  const hideFinanceOn = useAuthStore((s) => !!s.user?.hideFinance)

  useEffect(() => {
    if (!open) return
    function handleMouseDown(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', handleMouseDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleMouseDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  const fullName = `${user.firstName} ${user.lastName}`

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
        <UserAvatar
          name={fullName}
          src={user.avatarUrl}
          userId={user.id}
          size="md"
          isOnline={isOnline}
          isInHuddle={isInHuddle}
        />
        {!collapsed && (
          <div className="min-w-0 flex-1 text-left">
            <p className="text-sm font-medium text-ink truncate leading-tight">{fullName}</p>
            <p className="text-xs text-muted leading-tight">
              {user.accessRole?.name ?? roleLabel[user.role] ?? user.role}
            </p>
          </div>
        )}
      </button>

      {open && (
        <div
          role="menu"
          className={`absolute z-50 bottom-full mb-2 ${collapsed ? 'left-full ml-2' : 'left-0 right-0'} bg-panel border border-border rounded-lg shadow-lg py-1 min-w-[180px]`}
        >
          <button
            role="menuitem"
            onClick={() => {
              setOpen(false)
              navigate('/settings')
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
          {!user.accessRole && (user.role === 'OWNER' || isBdEquivalent(user.role)) && (
            <button
              role="menuitem"
              onClick={() => {
                setOpen(false)
                setHideFinanceOpen(true)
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
                {hideFinanceOn ? (
                  <>
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8Z" />
                    <circle cx="12" cy="12" r="3" />
                  </>
                ) : (
                  <>
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                    <line x1="1" y1="1" x2="23" y2="23" />
                  </>
                )}
              </svg>
              <span className="flex-1 text-left">
                {hideFinanceOn ? 'Show finance' : 'Hide finance'}
              </span>
              {hideFinanceOn && (
                <span className="text-[10px] uppercase tracking-wider text-muted font-medium">
                  On
                </span>
              )}
            </button>
          )}
          {!user.accessRole && (user.role === 'OWNER' || user.role === 'HR') && (
            <button
              role="menuitem"
              onClick={() => {
                setOpen(false)
                navigate('/team')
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
                <path d="M16 11c1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3 1.34 3 3 3Zm-8 0c1.66 0 3-1.34 3-3S9.66 5 8 5 5 6.34 5 8s1.34 3 3 3Zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5Zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5Z" />
              </svg>
              Workspace
            </button>
          )}
          {!user.accessRole && user.role === 'OWNER' && (
            <button
              role="menuitem"
              onClick={() => {
                setOpen(false)
                navigate('/trash')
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
                <polyline points="3 6 5 6 21 6" />
                <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                <path d="M10 11v6M14 11v6M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
              </svg>
              Trash
            </button>
          )}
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
      <HideFinanceDialog open={hideFinanceOpen} onClose={() => setHideFinanceOpen(false)} />
    </div>
  )
}
