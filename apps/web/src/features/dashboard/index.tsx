import { Suspense, lazy } from 'react'
import { useNavigate } from 'react-router'
import { hasRole, SALES_ROLES } from '@agencyos/types'
import { useAuthStore } from '@/shared/lib/auth'
import { useIsMobile } from '@/shared/hooks/use-is-mobile'
import { useMyLeadTeams } from '@/features/team-lead-dashboard/hooks/use-my-lead-teams'
import { OperationalDashboard } from './operational-dashboard'
import { DashboardSwitcher } from './components/dashboard-switcher'

const TeamLeadDashboard = lazy(() =>
  import('@/features/team-lead-dashboard').then((m) => ({ default: m.TeamLeadDashboard })),
)

const spinner = (
  <div className="flex items-center justify-center py-20">
    <div className="w-6 h-6 border-2 border-ink/20 border-t-ink rounded-full animate-spin" />
  </div>
)

export function Dashboard() {
  const role = useAuthStore((s) => s.user?.role)
  const isMobile = useIsMobile()
  const navigate = useNavigate()

  const { data: myTeams } = useMyLeadTeams()
  const leadsTeam = (myTeams?.length ?? 0) >= 1
  const canSeeSales = hasRole(role, SALES_ROLES) && !isMobile
  const showTeamLeadHome = leadsTeam && role !== 'OWNER' && role !== 'HR'

  if (showTeamLeadHome) {
    return (
      <Suspense fallback={spinner}>
        <TeamLeadDashboard teams={myTeams!} canSeeSales={canSeeSales} />
      </Suspense>
    )
  }

  if (!canSeeSales) return <OperationalDashboard />

  const tabs = [
    { key: 'operational', label: 'Operational', active: true },
    { key: 'fiverr', label: 'Fiverr', active: false, onClick: () => navigate('/fiverr-dashboard') },
  ]

  return (
    <div className="relative">
      <div className="flex justify-end mb-4 lg:mb-0 lg:absolute lg:right-0 lg:top-0 z-10">
        <DashboardSwitcher tabs={tabs} />
      </div>

      <OperationalDashboard />
    </div>
  )
}
