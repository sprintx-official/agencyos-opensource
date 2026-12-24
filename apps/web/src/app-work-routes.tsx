import { Route } from 'react-router'
import { BD_ROLES } from '@agencyos/types'
import { MobileGuard } from './shared/components/mobile-guard'
import { ProtectedRoute } from './app-route-guards'
import {
  Projects,
  DeliverablesListPage,
  ProjectDetail,
  ProjectDeliverableDetail,
  Conversations,
  DmRedirector,
  Meetings,
  MeetingDetailPage,
  LegacyMeetingRedirect,
  Calendar,
  Files,
  Tasks,
  Blockers,
  Activity,
  Settings,
  Docs,
  Trash,
  AccessRolesPage,
  PortfolioPage,
} from './lazy-pages'

export function workRoutes() {
  return (
    <>
      <Route
        path="/projects"
        element={
          <ProtectedRoute roles={['OWNER', ...BD_ROLES, 'BUILDER']}>
            <Projects />
          </ProtectedRoute>
        }
      />
      <Route
        path="/projects/deliverables"
        element={
          <ProtectedRoute roles={['OWNER', ...BD_ROLES]}>
            <DeliverablesListPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/projects/:id"
        element={
          <ProtectedRoute roles={['OWNER', ...BD_ROLES, 'BUILDER']}>
            <ProjectDetail />
          </ProtectedRoute>
        }
      />
      <Route
        path="/projects/:id/deliverables/:deliverableId"
        element={
          <ProtectedRoute roles={['OWNER', ...BD_ROLES, 'BUILDER']}>
            <ProjectDeliverableDetail />
          </ProtectedRoute>
        }
      />
      <Route
        path="/conversations/dm/:userId"
        element={
          <ProtectedRoute>
            <DmRedirector />
          </ProtectedRoute>
        }
      />
      <Route
        path="/conversations/:conversationId?"
        element={
          <ProtectedRoute>
            <Conversations />
          </ProtectedRoute>
        }
      />
      <Route
        path="/meetings"
        element={
          <ProtectedRoute roles={['OWNER', ...BD_ROLES, 'BUILDER', 'HR']}>
            <MobileGuard>
              <Meetings />
            </MobileGuard>
          </ProtectedRoute>
        }
      />
      <Route
        path="/meetings/:id"
        element={
          <ProtectedRoute roles={['OWNER', ...BD_ROLES, 'BUILDER', 'HR']}>
            <MeetingDetailPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/meetings/watch/:id"
        element={
          <ProtectedRoute roles={['OWNER', ...BD_ROLES, 'BUILDER', 'HR']}>
            <LegacyMeetingRedirect />
          </ProtectedRoute>
        }
      />
      <Route
        path="/calendar"
        element={
          <ProtectedRoute>
            <Calendar />
          </ProtectedRoute>
        }
      />
      <Route
        path="/files"
        element={
          <ProtectedRoute>
            <MobileGuard>
              <Files />
            </MobileGuard>
          </ProtectedRoute>
        }
      />
      <Route
        path="/tasks"
        element={
          <ProtectedRoute roles={['OWNER', ...BD_ROLES, 'BUILDER', 'HR', 'TEAM_LEAD']}>
            <Tasks />
          </ProtectedRoute>
        }
      />
      <Route
        path="/tasks/:taskId"
        element={
          <ProtectedRoute roles={['OWNER', ...BD_ROLES, 'BUILDER', 'HR', 'TEAM_LEAD']}>
            <Tasks />
          </ProtectedRoute>
        }
      />
      <Route element={<ProtectedRoute roles={['OWNER', ...BD_ROLES]} />}>
        <Route path="/portfolio" element={<PortfolioPage />} />
        <Route path="/portfolio/:id" element={<PortfolioPage />} />
      </Route>
      <Route
        path="/blockers"
        element={
          <ProtectedRoute>
            <Blockers />
          </ProtectedRoute>
        }
      />
      <Route
        path="/blockers/:blockerId"
        element={
          <ProtectedRoute>
            <Blockers />
          </ProtectedRoute>
        }
      />
      <Route
        path="/docs"
        element={
          <ProtectedRoute>
            <MobileGuard>
              <Docs />
            </MobileGuard>
          </ProtectedRoute>
        }
      />
      <Route
        path="/docs/:docId"
        element={
          <ProtectedRoute>
            <MobileGuard>
              <Docs />
            </MobileGuard>
          </ProtectedRoute>
        }
      />
      <Route
        path="/activity"
        element={
          <ProtectedRoute roles={['OWNER', ...BD_ROLES, 'BUILDER']}>
            <MobileGuard>
              <Activity />
            </MobileGuard>
          </ProtectedRoute>
        }
      />
      <Route
        path="/settings"
        element={
          <ProtectedRoute>
            <Settings />
          </ProtectedRoute>
        }
      />
      <Route
        path="/access-roles"
        element={
          <ProtectedRoute roles={['OWNER']}>
            <AccessRolesPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/trash"
        element={
          <ProtectedRoute roles={['OWNER']}>
            <MobileGuard>
              <Trash />
            </MobileGuard>
          </ProtectedRoute>
        }
      />
    </>
  )
}
