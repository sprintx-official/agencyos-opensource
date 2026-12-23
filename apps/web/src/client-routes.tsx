import { Suspense } from 'react'
import { Routes, Route, Navigate } from 'react-router'
import { ProtectedRoute, PublicOnlyRoute } from './app-route-guards'
import {
  Login,
  ForgotPassword,
  AcceptInvite,
  ResetPassword,
  Settings,
  ClientShell,
  ClientTasksPage,
  ClientVaultPage,
  ClientBlockersPage,
  ClientFilesPage,
  ClientDocsPage,
  TaskDetailModal,
  BlockerDetailModal,
} from './lazy-pages'

export function ClientRoutes() {
  return (
    <>
      <Suspense
        fallback={
          <div className="flex items-center justify-center h-screen">
            <div className="animate-spin h-8 w-8 border-2 border-accent border-t-transparent rounded-full" />
          </div>
        }
      >
        <Routes>
          <Route
            path="/login"
            element={
              <PublicOnlyRoute>
                <Login />
              </PublicOnlyRoute>
            }
          />
          <Route
            path="/forgot-password"
            element={
              <PublicOnlyRoute>
                <ForgotPassword />
              </PublicOnlyRoute>
            }
          />
          <Route
            path="/reset-password"
            element={
              <PublicOnlyRoute>
                <ResetPassword />
              </PublicOnlyRoute>
            }
          />
          <Route
            path="/accept-invite"
            element={
              <PublicOnlyRoute>
                <AcceptInvite />
              </PublicOnlyRoute>
            }
          />
          <Route
            element={
              <ProtectedRoute>
                <ClientShell />
              </ProtectedRoute>
            }
          >
            <Route path="/tasks" element={<ClientTasksPage />} />
            <Route path="/tasks/:taskId" element={<ClientTasksPage />} />
            <Route path="/vault" element={<ClientVaultPage />} />
            <Route path="/blockers" element={<ClientBlockersPage />} />
            <Route path="/blockers/:blockerId" element={<ClientBlockersPage />} />
            <Route path="/files" element={<ClientFilesPage />} />
            <Route path="/docs" element={<ClientDocsPage />} />
            <Route path="/docs/:docId" element={<ClientDocsPage />} />
            <Route path="/me" element={<Settings />} />
            <Route path="*" element={<Navigate to="/tasks" replace />} />
          </Route>
        </Routes>
      </Suspense>
      <Suspense fallback={null}>
        <Routes>
          <Route
            path="/tasks/:taskId"
            element={
              <ProtectedRoute>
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
        </Routes>
      </Suspense>
    </>
  )
}
