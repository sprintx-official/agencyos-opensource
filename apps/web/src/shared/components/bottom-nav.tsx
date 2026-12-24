import { Modal } from '@/shared/components/modal'
import { useIsMobile } from '@/shared/hooks/use-is-mobile'
import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { useAuthStore } from '@/shared/lib/auth'
import { useCanManage, useCanSee } from '@/shared/lib/access'
import { logoutSession } from '@/shared/lib/api'
import { unsubscribeFromPush } from '@/shared/lib/push-subscription'
import { navItems, adminItems, roleLabel } from './sidebar'
import { MobileDutyBar } from '@/features/attendance/components/mobile-duty-bar'

const bottomBarPaths = ['/', '/conversations', '/tasks', '/projects']

const icons: Record<string, { outline: React.ReactNode; filled: React.ReactNode }> = {
  '/': {
    outline: (
      <svg
        className="w-[21px] h-[21px]"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        viewBox="0 0 24 24"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M3 9.5L12 4l9 5.5V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9.5Z" />
        <path d="M9 21V14h6v7" />
      </svg>
    ),
    filled: (
      <svg
        className="w-[21px] h-[21px]"
        viewBox="0 0 24 24"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path
          d="M3 9.5L12 4l9 5.5V20a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1V9.5Z"
          fill="currentColor"
        />
      </svg>
    ),
  },
  '/projects': {
    outline: (
      <svg
        className="w-[21px] h-[21px]"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        viewBox="0 0 24 24"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" />
      </svg>
    ),
    filled: (
      <svg className="w-[21px] h-[21px]" viewBox="0 0 24 24">
        <path
          d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z"
          fill="currentColor"
        />
      </svg>
    ),
  },
  '/conversations': {
    outline: (
      <svg
        className="w-[21px] h-[21px]"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        viewBox="0 0 24 24"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10Z" />
      </svg>
    ),
    filled: (
      <svg className="w-[21px] h-[21px]" viewBox="0 0 24 24">
        <path
          d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10Z"
          fill="currentColor"
        />
      </svg>
    ),
  },
  '/tasks': {
    outline: (
      <svg
        className="w-[21px] h-[21px]"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        viewBox="0 0 24 24"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <polyline points="9 11 12 14 22 4" />
        <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
      </svg>
    ),
    filled: (
      <svg className="w-[21px] h-[21px]" viewBox="0 0 24 24">
        <rect x="3" y="3" width="18" height="18" rx="2" fill="currentColor" />
        <polyline
          points="9 11 12 14 22 4"
          fill="none"
          stroke="white"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
}

export function BottomNav() {
  const location = useLocation()
  const user = useAuthStore((s) => s.user)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const canSee = useCanSee()
  const mayCheckIn = useCanManage('attendance')

  if (!user) return null

  const allItems = [...navItems, ...adminItems].filter(canSee)
  const primaryItems = allItems
    .filter((item) => bottomBarPaths.includes(item.path))
    .sort((a, b) => bottomBarPaths.indexOf(a.path) - bottomBarPaths.indexOf(b.path))
  const moreItems = allItems.filter(
    (item) =>
      !bottomBarPaths.includes(item.path) && !(item as { mobileHidden?: boolean }).mobileHidden,
  )

  const isMoreActive = moreItems.some(
    (item) => location.pathname === item.path || location.pathname.startsWith(item.path + '/'),
  )

  return (
    <>
      {user.role !== 'OWNER' && mayCheckIn && <MobileDutyBar />}

      {/* Floating pill bottom bar */}
      <div className="md:hidden fixed bottom-3 left-4 right-4 z-50 safe-bottom">
        <nav className="bg-accent rounded-2xl shadow-[0_4px_20px_rgba(0,0,0,0.15)] px-1.5 py-1.5">
          <div className="flex items-center">
            {primaryItems.map((item) => {
              const isActive =
                location.pathname === item.path ||
                (item.path !== '/' && location.pathname.startsWith(item.path + '/'))
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={() => setDrawerOpen(false)}
                  className={`flex-1 flex flex-col items-center justify-center gap-[3px] py-2 rounded-xl transition-all duration-200 ${
                    isActive ? 'bg-white/15 text-white' : 'text-white/50 active:bg-white/10'
                  }`}
                >
                  {isActive ? icons[item.path]?.filled : icons[item.path]?.outline}
                  <span
                    className={`text-[10px] leading-none ${isActive ? 'font-semibold' : 'font-medium'}`}
                  >
                    {item.label}
                  </span>
                </Link>
              )
            })}

            {/* Menu button */}
            <button
              onClick={() => setDrawerOpen((v) => !v)}
              className={`flex-1 flex flex-col items-center justify-center gap-[3px] py-2 rounded-xl transition-all duration-200 ${
                drawerOpen || isMoreActive
                  ? 'bg-white/15 text-white'
                  : 'text-white/50 active:bg-white/10'
              }`}
            >
              {drawerOpen ? (
                <svg
                  className="w-[21px] h-[21px]"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  viewBox="0 0 24 24"
                  strokeLinecap="round"
                >
                  <path d="M18 6L6 18M6 6l12 12" />
                </svg>
              ) : (
                <svg
                  className="w-[21px] h-[21px]"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  viewBox="0 0 24 24"
                  strokeLinecap="round"
                >
                  <path d="M4 8h16M4 16h16" />
                </svg>
              )}
              <span
                className={`text-[10px] leading-none ${drawerOpen || isMoreActive ? 'font-semibold' : 'font-medium'}`}
              >
                Menu
              </span>
            </button>
          </div>
        </nav>
      </div>

      {/* Bottom drawer */}
      {drawerOpen && <BottomDrawer items={moreItems} onClose={() => setDrawerOpen(false)} />}
    </>
  )
}

function BottomDrawer({ items, onClose }: { items: typeof navItems; onClose: () => void }) {
  const location = useLocation()
  const user = useAuthStore((s) => s.user)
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

  const isMobile = useIsMobile()
  return (
    <Modal
      open={isMobile}
      onClose={onClose}
      unstyled
      ariaLabel="Navigation"
      className="fixed inset-0 bg-black/40 backdrop-blur-sm"
    >
      {/* Drawer */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-45 bg-surface rounded-t-2xl shadow-[0_-8px_30px_rgba(0,0,0,0.12)] animate-slide-up safe-bottom">
        {/* Handle */}
        <div className="flex justify-center pt-3 pb-2">
          <div className="w-9 h-1 rounded-full bg-ink/15" />
        </div>

        {/* Nav grid */}
        <nav className="px-4 pb-3 max-h-[55vh] overflow-y-auto">
          <div className="grid grid-cols-3 gap-2">
            {items.map((item) => {
              const isActive =
                location.pathname === item.path ||
                (item.path !== '/' && location.pathname.startsWith(item.path + '/'))
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={onClose}
                  className={`flex flex-col items-center gap-1.5 px-2 py-3.5 rounded-2xl text-xs transition-all ${
                    isActive
                      ? 'bg-accent text-white font-medium shadow-sm'
                      : 'bg-ink/[0.04] text-ink hover:bg-ink/[0.07] active:scale-95'
                  }`}
                >
                  <span className={isActive ? 'text-white' : 'text-ink/60'}>{item.icon}</span>
                  <span className="leading-tight text-center">{item.label}</span>
                </Link>
              )
            })}
          </div>
        </nav>

        {/* User footer */}
        {user && (
          <div className="mx-4 mb-20 px-3 py-3 rounded-2xl bg-ink/[0.04] flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-accent text-surface flex items-center justify-center text-xs font-bold flex-shrink-0 select-none">
              {user.firstName[0]}
              {user.lastName[0]}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-ink truncate leading-tight">
                {user.firstName} {user.lastName}
              </p>
              <p className="text-[11px] text-muted leading-tight mt-0.5">
                {user.accessRole?.name ?? roleLabel[user.role] ?? user.role}
              </p>
            </div>
            <button
              onClick={handleLogout}
              className="text-muted hover:text-destructive transition-colors p-2 rounded-xl hover:bg-destructive-foreground"
              title="Sign out"
              aria-label="Sign out"
            >
              <svg
                className="w-4 h-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                viewBox="0 0 24 24"
              >
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
              </svg>
            </button>
          </div>
        )}
      </div>
    </Modal>
  )
}
