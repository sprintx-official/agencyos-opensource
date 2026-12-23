import { useState } from 'react'
import { Outlet, useLocation } from 'react-router'
import { ClientSidebar } from './client-sidebar'
import { ErrorBoundary } from '@/shared/components/error-boundary'
import { useNotificationsSocket } from '@/shared/hooks/use-notifications-socket'

const COLLAPSED_KEY = 'client-sidebar-collapsed'

export function ClientShell() {
  useNotificationsSocket()
  const { pathname } = useLocation()
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSED_KEY) === 'true')

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev
      localStorage.setItem(COLLAPSED_KEY, String(next))
      return next
    })
  }

  return (
    <div className="flex h-dvh overflow-hidden pt-[env(safe-area-inset-top,0px)]">
      <ClientSidebar collapsed={collapsed} onToggle={toggleCollapsed} />
      <main className="flex-1 overflow-y-auto">
        <ErrorBoundary resetKey={pathname}>
          <Outlet />
        </ErrorBoundary>
      </main>
    </div>
  )
}
