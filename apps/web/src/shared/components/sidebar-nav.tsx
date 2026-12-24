import { Link, useLocation } from 'react-router'
import { useAuthStore } from '@/shared/lib/auth'
import { useCanSee } from '@/shared/lib/access'
import { useChatStore } from '@/shared/lib/chat-store'
import { useShallow } from 'zustand/react/shallow'
import { useExtractionFailures } from '@/features/file-intelligence/use-extraction-failures'
import { useImportChatStore } from '@/features/import-chat/import-chat-store'
import { SidebarWorkstation, WORKSTATION_PATHS, WORKSTATION_ROLES } from './sidebar-workstation'

import { navItems, adminItems } from './sidebar-nav-items'

export { roleLabel } from '@/shared/lib/constants'
export { navItems, adminItems }

const PRIMARY_NAV_PATHS = [
  '/',
  '/conversations',
  '/tasks',
  '/projects',
  '/docs',
  '/files',
  '/blockers',
]
type NavItem = (typeof navItems)[number]

const sortByPathOrder = (paths: string[]) => (a: NavItem, b: NavItem) =>
  paths.indexOf(a.path) - paths.indexOf(b.path)

function selectNavByPaths(paths: string[], userRole: string) {
  return navItems
    .filter((item) => paths.includes(item.path) && item.roles.includes(userRole))
    .sort(sortByPathOrder(paths))
}

export function selectWorkstationNav(userRole: string | undefined) {
  if (!userRole || !WORKSTATION_ROLES.includes(userRole)) return []
  return selectNavByPaths(WORKSTATION_PATHS, userRole)
}

const HR_DESK_PATHS = ['/employees', '/attendance', '/leaves-admin', '/asset-management', '/hiring']

export function selectHrDeskNav(userRole: string | undefined) {
  if (userRole !== 'OWNER') return []
  return selectNavByPaths(HR_DESK_PATHS, userRole)
}

interface SidebarNavProps {
  userRole: string | undefined
  collapsed: boolean
  onNavigate?: () => void
}

export function SidebarNav({ userRole, collapsed, onNavigate }: SidebarNavProps) {
  const location = useLocation()

  const { hasProjectUnread, conversationUnreadCount } = useChatStore(
    useShallow((s) => ({
      hasProjectUnread: Object.values(s.projectUnreadCounts).some((n) => n > 0),
      conversationUnreadCount: Object.values(s.conversationUnreadCounts).reduce(
        (sum, n) => sum + n,
        0,
      ),
    })),
  )

  const hasExtractionFailures = useExtractionFailures(userRole === 'OWNER')
  const canSee = useCanSee()
  // A custom role's `userRole` changes per page, so its menu is never grouped by role.
  const isCustom = useAuthStore((s) => !!s.user?.accessRole)
  const groupRole = isCustom ? undefined : userRole

  const visibleNav = navItems.filter(canSee)
  const workstationNav = selectWorkstationNav(groupRole)
  const isGrouped = workstationNav.length > 0
  const hrDeskNav = selectHrDeskNav(groupRole)
  const isHrDeskGrouped = hrDeskNav.length > 0
  const primaryNav = visibleNav
    .filter(
      (item) =>
        PRIMARY_NAV_PATHS.includes(item.path) &&
        !(isGrouped && WORKSTATION_PATHS.includes(item.path)),
    )
    .sort(sortByPathOrder(PRIMARY_NAV_PATHS))
  const hrNav = visibleNav
    .filter((item) => HR_DESK_PATHS.includes(item.path))
    .sort(sortByPathOrder(HR_DESK_PATHS))
  const secondaryNav = visibleNav.filter(
    (item) => !PRIMARY_NAV_PATHS.includes(item.path) && !HR_DESK_PATHS.includes(item.path),
  )
  const visibleAdmin = adminItems.filter((item) => item.path !== '/settings' && canSee(item))
  const settingsItem = adminItems.find((item) => item.path === '/settings')
  const showHrNavAtBottom =
    groupRole === 'BD' || groupRole === 'BD_MANAGER' || groupRole === 'BD_INTERN'

  const linkClass = (isActive: boolean) =>
    `sidebar-link flex items-center rounded-md text-sm transition-colors focus-visible:ring-2 focus-visible:ring-accent/50 focus-visible:outline-none ${
      collapsed
        ? `justify-center p-2 ${isActive ? 'bg-warm text-ink' : 'text-muted hover:bg-warm'}`
        : `gap-2.5 px-3 py-2 ${isActive ? 'bg-warm text-ink font-medium' : 'text-muted hover:bg-warm'}`
    }`
  const isPathActive = (path: string) =>
    path === '/'
      ? location.pathname === path
      : location.pathname === path || location.pathname.startsWith(`${path}/`)

  const unreadLabel = (count: number) => (count > 99 ? '99+' : String(count))

  const renderHrNav = () => (
    <>
      {hrNav.length > 0 && (
        <div className={collapsed ? 'my-1 border-t border-border' : 'pt-3'}>
          {!collapsed && (
            <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted">
              HR
            </div>
          )}
        </div>
      )}

      {hrNav.map((item) => {
        const label =
          item.path === '/attendance' &&
          (groupRole === 'BD' ||
            groupRole === 'BD_MANAGER' ||
            groupRole === 'BD_INTERN' ||
            groupRole === 'BUILDER')
            ? 'Employee Portal'
            : item.label
        return (
          <Link
            key={item.path}
            to={item.path}
            onClick={onNavigate}
            data-tip={collapsed ? label : undefined}
            className={linkClass(isPathActive(item.path))}
          >
            {item.icon}
            {!collapsed && label}
          </Link>
        )
      })}
    </>
  )

  return (
    <nav
      className={`flex-1 overflow-y-auto space-y-px ${collapsed ? 'px-1.5 py-2' : 'px-3 py-3 space-y-0.5'}`}
    >
      {primaryNav.map((item) => {
        const showDot = item.path === '/projects' && hasProjectUnread
        const unreadCount = item.path === '/conversations' ? conversationUnreadCount : 0
        const label =
          item.path === '/attendance' &&
          (groupRole === 'BD' ||
            groupRole === 'BD_MANAGER' ||
            groupRole === 'BD_INTERN' ||
            groupRole === 'BUILDER')
            ? 'Employee Portal'
            : item.label
        return (
          <Link
            key={item.path}
            to={item.path}
            onClick={onNavigate}
            data-tip={collapsed ? label : undefined}
            className={linkClass(isPathActive(item.path))}
          >
            <span className="relative inline-flex">
              {item.icon}
              {showDot && (
                <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-red-500" />
              )}
              {collapsed && unreadCount > 0 && (
                <span className="absolute -top-2 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-red-500 text-white text-[9px] leading-4 text-center font-semibold">
                  {unreadLabel(unreadCount)}
                </span>
              )}
            </span>
            {!collapsed && <span className="min-w-0 flex-1 truncate">{label}</span>}
            {!collapsed && unreadCount > 0 && (
              <span className="ml-auto min-w-[18px] h-[18px] px-1.5 rounded-full bg-red-500 text-white text-[10px] leading-[18px] text-center font-semibold">
                {unreadLabel(unreadCount)}
              </span>
            )}
          </Link>
        )
      })}

      {isGrouped && (
        <SidebarWorkstation
          items={workstationNav}
          collapsed={collapsed}
          rowClass={linkClass}
          isPathActive={isPathActive}
          showUnreadDot={hasProjectUnread && workstationNav.some((i) => i.path === '/projects')}
          onNavigate={onNavigate}
        />
      )}

      {isHrDeskGrouped && (
        <SidebarWorkstation
          items={hrDeskNav}
          collapsed={collapsed}
          rowClass={linkClass}
          isPathActive={isPathActive}
          showUnreadDot={false}
          label="HR Desk"
          testId="sidebar-hr-desk"
          onNavigate={onNavigate}
        />
      )}

      {!isHrDeskGrouped && !showHrNavAtBottom && renderHrNav()}

      {secondaryNav.length > 0 && (
        <div className={`border-t border-border ${collapsed ? 'my-1' : 'mt-3 mb-1'}`} />
      )}

      {secondaryNav.map((item) => (
        <Link
          key={item.path}
          to={item.path}
          onClick={onNavigate}
          data-tip={collapsed ? item.label : undefined}
          className={linkClass(isPathActive(item.path))}
        >
          {item.icon}
          {!collapsed && item.label}
        </Link>
      ))}

      {(visibleAdmin.length > 0 || settingsItem) && (
        <div className={`border-t border-border ${collapsed ? 'my-1' : 'mt-3 mb-1'}`} />
      )}

      {visibleAdmin.map((item) => {
        if (item.path === '/import') {
          return (
            <button
              key={item.path}
              type="button"
              onClick={() => {
                useImportChatStore.getState().open()
                onNavigate?.()
              }}
              data-tip={collapsed ? item.label : undefined}
              className={`${linkClass(false)} w-full text-left`}
            >
              {item.icon}
              {!collapsed && item.label}
            </button>
          )
        }
        return (
          <Link
            key={item.path}
            to={item.path}
            onClick={onNavigate}
            data-tip={collapsed ? item.label : undefined}
            className={linkClass(isPathActive(item.path))}
          >
            {item.icon}
            {!collapsed && item.label}
          </Link>
        )
      })}

      {settingsItem && userRole && settingsItem.roles.includes(userRole) && (
        <Link
          to={settingsItem.path}
          onClick={onNavigate}
          data-tip={collapsed ? settingsItem.label : undefined}
          className={linkClass(location.pathname === settingsItem.path)}
        >
          <span className="relative inline-flex">
            {settingsItem.icon}
            {hasExtractionFailures && (
              <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-red-500" />
            )}
          </span>
          {!collapsed && settingsItem.label}
        </Link>
      )}

      {showHrNavAtBottom && renderHrNav()}
    </nav>
  )
}
