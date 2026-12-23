import { Navigate, Route } from 'react-router'
import { BD_ROLES, SALES_ROLES } from '@agencyos/types'
import { MobileGuard } from './shared/components/mobile-guard'
import { ProtectedRoute } from './app-route-guards'
import {
  Accounts,
  AccountDetail,
  AccountWorkspace,
  FiverrDashboard,
  SalesChannels,
  SalesChannelDetail,
  Opportunities,
} from './lazy-pages'

const accountsBoard = (
  <ProtectedRoute roles={['OWNER', ...BD_ROLES]}>
    <MobileGuard>
      <Accounts />
    </MobileGuard>
  </ProtectedRoute>
)

export function salesRoutes() {
  return (
    <>
      <Route element={<ProtectedRoute roles={[...SALES_ROLES]} />}>
        <Route path="/fiverr-dashboard" element={<FiverrDashboard />} />
      </Route>
      <Route path="/accounts" element={<Navigate to="/accounts/workspace" replace />} />
      <Route
        path="/accounts/workspace/:accountId?"
        element={
          <ProtectedRoute roles={['OWNER', ...BD_ROLES]}>
            <MobileGuard>
              <AccountWorkspace />
            </MobileGuard>
          </ProtectedRoute>
        }
      />
      <Route path="/accounts/kanban" element={accountsBoard} />
      <Route path="/accounts/list" element={accountsBoard} />
      <Route
        path="/accounts/:id"
        element={
          <ProtectedRoute roles={['OWNER', ...BD_ROLES]}>
            <MobileGuard>
              <AccountDetail />
            </MobileGuard>
          </ProtectedRoute>
        }
      />
      <Route
        path="/sales-channels"
        element={
          <ProtectedRoute roles={[...SALES_ROLES]}>
            <MobileGuard>
              <SalesChannels />
            </MobileGuard>
          </ProtectedRoute>
        }
      />
      <Route
        path="/sales-channels/:id"
        element={
          <ProtectedRoute roles={[...SALES_ROLES]}>
            <MobileGuard>
              <SalesChannelDetail />
            </MobileGuard>
          </ProtectedRoute>
        }
      />
      <Route
        path="/opportunities"
        element={
          <ProtectedRoute roles={['OWNER', ...BD_ROLES]}>
            <MobileGuard>
              <Opportunities />
            </MobileGuard>
          </ProtectedRoute>
        }
      />
      <Route
        path="/opportunities/:opportunityId"
        element={
          <ProtectedRoute roles={['OWNER', ...BD_ROLES]}>
            <MobileGuard>
              <Opportunities />
            </MobileGuard>
          </ProtectedRoute>
        }
      />
    </>
  )
}
