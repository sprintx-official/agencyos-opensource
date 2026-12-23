import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuthStore } from './shared/lib/auth'
import { isClientPathAllowed } from './shared/lib/feature-flags'

export function ProtectedRoute({
  children,
  roles,
}: {
  children?: React.ReactNode
  roles?: string[]
}) {
  const user = useAuthStore((s) => s.user)
  const { pathname } = useLocation()
  const content = children ?? <Outlet />
  if (!user) return <Navigate to="/login" replace />

  if (user.role === 'CLIENT') {
    if (!isClientPathAllowed(pathname)) return <Navigate to="/tasks" replace />
    return <>{content}</>
  }

  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />
  return <>{content}</>
}

export function PublicOnlyRoute({ children }: { children?: React.ReactNode }) {
  const user = useAuthStore((s) => s.user)
  if (user) return <Navigate to="/" replace />
  return <>{children ?? <Outlet />}</>
}
