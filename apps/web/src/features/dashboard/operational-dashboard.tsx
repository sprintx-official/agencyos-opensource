import { useCanSee } from '@/shared/lib/access'
import { useState } from 'react'
import { useAuthStore } from '@/shared/lib/auth'
import { useDashboardStats } from './api'
import { UpcomingDeadlinesPanel } from './components/upcoming-deadlines-panel'
import { UnfinishedDeliverablesPanel } from './components/unfinished-deliverables-panel'
import { RecentBlockersPanel } from './components/recent-blockers-panel'
import { UpcomingMeetingsPanel } from './components/upcoming-meetings-panel'
import { FiverrLeadsPanel } from './components/fiverr-leads-panel'
import { DashboardOpportunityDetail } from './components/dashboard-opportunity-detail'
import { HoursPanel } from '@/features/hours-sheet/components/hours-panel'
import { PeopleOverviewPanel } from '@/features/people-overview'

function getGreeting(): string {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

export function OperationalDashboard() {
  const [selectedOpportunityId, setSelectedOpportunityId] = useState<string | null>(null)
  const user = useAuthStore((s) => s.user)
  const role = user?.role || 'BUILDER'
  // Hours are attendance data; a custom role may have the dashboard without them.
  const showHours = useCanSee()({ path: '/attendance' })
  const isHr = role === 'HR'
  const isBuilder = role === 'BUILDER'
  const showFiverrLeads = role === 'BD' || role === 'BD_MANAGER'

  const { data: stats, isLoading } = useDashboardStats(!isHr)

  const dateString = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })

  if (!isHr && isLoading) {
    return (
      <div>
        <h1
          className="text-2xl text-ink"
          style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
        >
          {getGreeting()}, {user?.firstName}
        </h1>
        <p className="text-sm text-muted mt-1">{dateString}</p>
        <div className="mt-8 flex items-center justify-center py-20">
          <div className="w-6 h-6 border-2 border-ink/20 border-t-ink rounded-full animate-spin" />
        </div>
      </div>
    )
  }

  return (
    <div>
      <h1
        className="text-2xl text-ink"
        style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
      >
        {getGreeting()}, {user?.firstName}
      </h1>
      <p className="text-sm text-muted mt-1">{dateString}</p>

      {(role === 'OWNER' || isHr) && (
        <div className="mt-6">
          <PeopleOverviewPanel />
        </div>
      )}

      {!isHr && stats && (
        <>
          {isBuilder && showHours && (
            <div className="mt-6">
              <HoursPanel />
            </div>
          )}

          <div className="mt-6 grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            {role === 'OWNER' ? (
              <UnfinishedDeliverablesPanel items={stats!.unfinishedDeliverables} />
            ) : (
              <UpcomingDeadlinesPanel items={stats!.upcomingDeadlines} />
            )}
            {showFiverrLeads && (
              <FiverrLeadsPanel items={stats!.fiverrLeads} onOpen={setSelectedOpportunityId} />
            )}
            <RecentBlockersPanel items={stats!.recentBlockers} />
            {isBuilder && <UpcomingMeetingsPanel items={stats!.upcomingMeetings} />}
          </div>

          {selectedOpportunityId && (
            <DashboardOpportunityDetail
              id={selectedOpportunityId}
              onClose={() => setSelectedOpportunityId(null)}
            />
          )}
        </>
      )}
    </div>
  )
}
