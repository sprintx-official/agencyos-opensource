import { Navigate, Outlet, useLocation } from 'react-router'
import { MODULES, MODULE_KEYS, canOpenPath, type ModuleAccess } from '@agencyos/types'
import { NoAccess } from './shared/components/no-access'
import { useAuthStore } from './shared/lib/auth'
import { isClientPathAllowed } from './shared/lib/feature-flags'

export function ProtectedRoute({
  children,
  roles,
  overlay = false,
  shell = false,
}: {
  children?: React.ReactNode
  roles?: string[]
  /** A modal drawn over another page, which shows its own "no access" notice. */
  overlay?: boolean
  /** The layout around the pages: it needs a signed-in user, and each page checks its own access. */
  shell?: boolean
}) {
  const user = useAuthStore((s) => s.user)
  const { pathname } = useLocation()
  const content = children ?? <Outlet />
  if (!user) return <Navigate to="/login" replace />

  if (user.role === 'CLIENT') {
    if (!isClientPathAllowed(pathname)) return <Navigate to="/tasks" replace />
    return <>{content}</>
  }

  if (shell) return <>{content}</>
  const denied = overlay ? null : <NoAccess />
  if (user.accessRole) {
    const { modules } = user.accessRole
    if (canOpenPath(modules, pathname)) return <>{content}</>
    const home = pathname === '/' ? firstModulePath(modules) : undefined
    return home ? <Navigate to={home} replace /> : denied
  }

  if (roles && !roles.includes(user.role)) return denied
  return <>{content}</>
}

const firstModulePath = (access: ModuleAccess) => {
  const key = MODULE_KEYS.find((module) => access[module])
  return key ? MODULES[key].paths[0] : undefined
}

export function PublicOnlyRoute({ children }: { children?: React.ReactNode }) {
  const user = useAuthStore((s) => s.user)
  if (user) return <Navigate to="/" replace />
  return <>{children ?? <Outlet />}</>
}
