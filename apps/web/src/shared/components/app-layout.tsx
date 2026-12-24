import { useState } from 'react'
import { Outlet, useLocation } from 'react-router'
import { useAuthStore } from '@/shared/lib/auth'
import { useCanManage } from '@/shared/lib/access'
import { Sidebar } from './sidebar'
import { BottomNav } from './bottom-nav'
import { MobileTopBar } from './mobile-top-bar'
import { CommandPalette } from '@/shared/components/command-palette'
import { ErrorBoundary } from '@/shared/components/error-boundary'
import { useNotificationsSocket } from '@/shared/hooks/use-notifications-socket'
import { usePresenceSync } from '@/shared/hooks/use-presence-sync'
import { useOutboxFlush } from '@/features/projects/components/project-chat/use-outbox-flush'

const FULL_BLEED_PREFIXES = [
  '/conversations',
  '/calendar',
  '/docs',
  '/tasks',
  '/blockers',
  '/accounts/list',
  '/accounts/kanban',
  '/accounts/workspace',
  '/hiring/candidates',
]

function ViewOnlyNotice() {
  return (
    <p className="shrink-0 border-b border-border bg-warm px-4 py-1.5 text-xs text-muted">
      View only: your role cannot make changes here.
    </p>
  )
}

export function AppLayout() {
  useNotificationsSocket()
  usePresenceSync()
  useOutboxFlush()
  const { pathname } = useLocation()
  const isFullBleed = FULL_BLEED_PREFIXES.some(
    (p) => pathname === p || pathname.startsWith(p + '/'),
  )
  const isConversationDetail = pathname.startsWith('/conversations/')
  const role = useAuthStore((s) => s.user?.role)
  const mayCheckIn = useCanManage('attendance')
  const viewOnly = !useCanManage()
  const hasDutyBar = !isConversationDetail && !!role && role !== 'OWNER' && mayCheckIn
  const mobilePad = hasDutyBar
    ? 'pb-[calc(10rem+env(safe-area-inset-bottom,0px))]'
    : 'pb-[calc(5rem+env(safe-area-inset-bottom,0px))]'
  const [collapsed, setCollapsed] = useState(
    () => localStorage.getItem('sidebar-collapsed') === 'true',
  )

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev
      localStorage.setItem('sidebar-collapsed', String(next))
      return next
    })
  }

  return (
    <div className="fixed inset-0 flex overflow-hidden pt-[env(safe-area-inset-top,0px)]">
      {/* Desktop sidebar */}
      <div className="hidden md:block">
        <Sidebar collapsed={collapsed} onToggle={toggleCollapsed} />
      </div>

      {/* Mobile top bar */}
      <MobileTopBar />

      {/* Main content */}
      {isFullBleed ? (
        <main
          className={`flex-1 overflow-hidden flex flex-col pt-12 md:pb-0 md:pt-0 ${
            isConversationDetail ? 'pb-[env(safe-area-inset-bottom,0px)]' : mobilePad
          }`}
        >
          {viewOnly && <ViewOnlyNotice />}
          <ErrorBoundary resetKey={pathname}>
            <Outlet />
          </ErrorBoundary>
        </main>
      ) : (
        <main className={`flex-1 overflow-y-auto pt-12 md:pb-0 md:pt-0 ${mobilePad}`}>
          {viewOnly && <ViewOnlyNotice />}
          <div className="mx-auto px-4 py-4 sm:px-6 sm:py-6 md:px-8 md:py-8">
            <ErrorBoundary>
              <Outlet />
            </ErrorBoundary>
          </div>
        </main>
      )}

      {/* Mobile bottom navigation */}
      {!isConversationDetail && <BottomNav />}

      <CommandPalette />
    </div>
  )
}
