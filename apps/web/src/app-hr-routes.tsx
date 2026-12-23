import { Route } from 'react-router'
import { BD_ROLES } from '@agencyos/types'
import { MobileGuard } from './shared/components/mobile-guard'
import { ProtectedRoute } from './app-route-guards'
import {
  TeamManagement,
  EmployeesPage,
  Attendance,
  LeavesAdminPage,
  AssetsListPage,
  HiringPage,
  CandidateDetailPage,
} from './lazy-pages'

export function hrRoutes() {
  return (
    <>
      <Route
        path="/attendance"
        element={
          <ProtectedRoute roles={['OWNER', ...BD_ROLES, 'BUILDER', 'HR']}>
            <Attendance />
          </ProtectedRoute>
        }
      />
      <Route
        path="/leaves-admin"
        element={
          <ProtectedRoute roles={['OWNER', 'HR']}>
            <LeavesAdminPage />
          </ProtectedRoute>
        }
      />
      <Route element={<ProtectedRoute roles={['OWNER', 'HR']} />}>
        <Route path="/asset-management" element={<AssetsListPage />} />
      </Route>
      <Route element={<ProtectedRoute roles={['OWNER', 'HR', ...BD_ROLES, 'BUILDER']} />}>
        <Route path="/hiring" element={<HiringPage />} />
        <Route path="/hiring/candidates/:id" element={<CandidateDetailPage />} />
      </Route>
      <Route
        path="/team"
        element={
          <ProtectedRoute roles={['OWNER', 'HR']}>
            <MobileGuard>
              <TeamManagement />
            </MobileGuard>
          </ProtectedRoute>
        }
      />
      <Route element={<ProtectedRoute roles={['OWNER', 'HR']} />}>
        <Route path="/employees" element={<EmployeesPage />} />
        <Route path="/employees/:employeeId" element={<EmployeesPage />} />
      </Route>
    </>
  )
}
