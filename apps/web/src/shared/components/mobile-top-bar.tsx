import { useLocation } from 'react-router'
import { NotificationBell } from './notification-bell'

const TITLES: Record<string, string> = {
  '/': 'Home',
  '/projects': 'Projects',
  '/conversations': 'Inbox',
  '/tasks': 'Tasks',
  '/calendar': 'Calendar',
  '/settings': 'Settings',
  '/meetings': 'Meetings',
  '/files': 'Files',
  '/docs': 'Docs',
  '/accounts': 'Accounts',
  '/activity': 'Activity',
  '/opportunities': 'Opportunities',
  '/team': 'Workspace',
  '/trash': 'Trash',
  '/sales-channels': 'Sales',
}

function getTitle(pathname: string): string {
  if (TITLES[pathname]) return TITLES[pathname]
  const base = '/' + pathname.split('/').filter(Boolean)[0]
  return TITLES[base] ?? 'AgencyOS'
}

function openSearch() {
  window.dispatchEvent(new CustomEvent('agency:open-search'))
}

export function MobileTopBar() {
  const { pathname } = useLocation()
  const title = getTitle(pathname)

  return (
    <header className="md:hidden fixed top-0 left-0 right-0 z-30 bg-surface border-b border-border pt-[env(safe-area-inset-top,0px)]">
      <div className="h-12 flex items-center justify-between px-4">
        <h1 className="text-base font-semibold text-ink truncate">{title}</h1>
        <div className="flex items-center gap-1">
          <button
            onClick={openSearch}
            aria-label="Search"
            className="p-2 text-muted hover:text-ink hover:bg-warm rounded-lg transition-colors"
          >
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              viewBox="0 0 24 24"
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" strokeLinecap="round" />
            </svg>
          </button>
          <NotificationBell />
        </div>
      </div>
    </header>
  )
}
