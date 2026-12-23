import { Suspense, useEffect } from 'react'
import { Routes, Route, Navigate, useLocation, type Location } from 'react-router'
import { Toaster } from 'sonner'
import { BD_ROLES } from '@agencyos/types'
import { AppLayout } from './shared/components/app-layout'
import { ProtectedRoute } from './app-route-guards'
import { publicRoutes } from './app-public-routes'
import { useAuthStore } from './shared/lib/auth'
import { ClientRoutes } from './client-routes'
import { forceDisconnect, HuddleMount, HuddleWindowRoute } from './features/calls'
import { useHuddleStore } from './features/calls/store/huddle-store'
import {
  ImportChatModal,
  MessageActionModals,
  Dashboard,
  TaskDetailModal,
  BlockerDetailModal,
  EmployeeProfileModal,
  OpportunityDetailModal,
} from './lazy-pages'
import { salesRoutes } from './app-sales-routes'
import { hrRoutes } from './app-hr-routes'
import { workRoutes } from './app-work-routes'

export function AppRoutes() {
  const user = useAuthStore((s) => s.user)
  const active = useHuddleStore((s) => s.active)
  const location = useLocation()
  const backgroundLocation = (location.state as { backgroundLocation?: Location } | null)
    ?.backgroundLocation

  useEffect(() => {
    if (!user && active) forceDisconnect()
  }, [user, active])

  if (user?.role === 'CLIENT' && location.pathname !== '/privacy') return <ClientRoutes />

  return (
    <>
      <Suspense
        fallback={
          <div className="flex items-center justify-center h-screen">
            <div className="animate-spin h-8 w-8 border-2 border-accent border-t-transparent rounded-full" />
          </div>
        }
      >
        <Routes location={backgroundLocation ?? location}>
          {publicRoutes()}
          <Route
            element={
              <ProtectedRoute>
                <AppLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/" element={<Dashboard />} />
            {salesRoutes()}
            {hrRoutes()}
            {workRoutes()}
          </Route>
          <Route path="/calls/window/:conversationId" element={<HuddleWindowRoute />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      <Suspense fallback={null}>
        <Routes>
          <Route
            path="/employees/:employeeId"
            element={
              <ProtectedRoute roles={['OWNER', 'HR']}>
                <EmployeeProfileModal />
              </ProtectedRoute>
            }
          />
          <Route
            path="/tasks/:taskId"
            element={
              <ProtectedRoute roles={['OWNER', 'HR', ...BD_ROLES, 'BUILDER', 'TEAM_LEAD']}>
                <TaskDetailModal />
              </ProtectedRoute>
            }
          />
          <Route
            path="/blockers/:blockerId"
            element={
              <ProtectedRoute>
                <BlockerDetailModal />
              </ProtectedRoute>
            }
          />
          <Route
            path="/opportunities/:opportunityId"
            element={
              <ProtectedRoute roles={['OWNER', ...BD_ROLES]}>
                <OpportunityDetailModal />
              </ProtectedRoute>
            }
          />
        </Routes>
      </Suspense>
      <Toaster position="top-right" />
      <Suspense fallback={null}>
        <ImportChatModal />
        <MessageActionModals />
      </Suspense>
      <HuddleMount />
    </>
  )
}
