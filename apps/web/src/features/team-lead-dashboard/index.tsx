import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { BarChart3, Users } from 'lucide-react'
import type { TeamInfo } from '@agencyos/types'
import { useAuthStore } from '@/shared/lib/auth'
import { UserAvatar } from '@/shared/components/user-avatar'
import { TeamAvatar } from '@/features/teams/components/team-avatar'
import { PeriodSwitcher } from './components/period-switcher'
import { PopoverSelect, type PopoverSelectOption } from './components/popover-select'
import { WidgetCard } from './components/widget-card'
import { KpiStrip } from './components/kpi-strip'
import { TeamTasksBoard } from './components/team-tasks-board'
import { TeamBlockersCard } from './components/team-blockers-card'
import { AttendanceCard } from './components/attendance-card'
import { CapacityDonut } from './components/capacity-donut'
import { TeamHoursCard } from './components/team-hours-card'
import { TeamMeetingsCard } from './components/team-meetings-card'
import { PortfolioCard } from './components/portfolio-card'
import { DonutSkeleton, KpiStripSkeleton, RowsSkeleton } from './components/skeletons'
import { WorkStatusReviewCard } from '@/features/work-status/components/work-status-review-card'
import { PeopleOverviewPanel } from '@/features/people-overview'
import { useTeamWorkStatus } from '@/features/work-status/api'
import {
  useTeamAttendance,
  useTeamCapacity,
  useTeamHours,
  useTeamMeetings,
  useTeamSummary,
} from './hooks/use-team-widgets'
import type { Period } from './lib/period'
import type { ScopeArgs } from './types'

const PERIOD_LABEL: Record<Period, string> = {
  day: 'Today',
  week: 'This week',
  month: 'This month',
}

function getGreeting(): string {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

interface TeamLeadDashboardProps {
  teams: TeamInfo[]
  canSeeSales?: boolean
}

export function TeamLeadDashboard({ teams, canSeeSales = false }: TeamLeadDashboardProps) {
  const user = useAuthStore((s) => s.user)
  const navigate = useNavigate()
  const [selectedTeamId, setSelectedTeamId] = useState(teams[0]?.id ?? '')
  const [period, setPeriod] = useState<Period>('day')
  const [date, setDate] = useState(() => new Date())
  const [memberId, setMemberId] = useState<string | null>(null)

  const selectedTeam = useMemo(
    () => teams.find((t) => t.id === selectedTeamId) ?? teams[0],
    [teams, selectedTeamId],
  )

  const members = useMemo(
    () => (selectedTeam ? [selectedTeam.teamLead, ...selectedTeam.members] : []),
    [selectedTeam],
  )

  // Drop a stale member filter when the selected team no longer contains it.
  const effectiveMemberId = members.some((m) => m.id === memberId) ? memberId : null
  const teamId = selectedTeam?.id ?? ''

  const teamOptions: PopoverSelectOption[] = teams.map((t) => ({
    id: t.id,
    label: t.name,
    leading: <TeamAvatar name={t.name} size="sm" />,
  }))

  const memberOptions: PopoverSelectOption[] = [
    {
      id: '',
      label: 'Whole team',
      leading: (
        <span className="w-6 h-6 rounded-lg bg-warm flex items-center justify-center shrink-0">
          <Users size={12} className="text-muted" />
        </span>
      ),
    },
    ...members.map((m) => ({
      id: m.id,
      label: `${m.firstName} ${m.lastName}`,
      leading: (
        <UserAvatar
          name={`${m.firstName} ${m.lastName}`}
          src={m.avatarUrl}
          userId={m.id}
          size="sm"
        />
      ),
    })),
  ]

  const memberScope: ScopeArgs = { teamId, period, date, memberId: effectiveMemberId }
  const teamScope: ScopeArgs = { teamId, period, date }

  const summary = useTeamSummary(memberScope)
  const capacity = useTeamCapacity(memberScope)
  const hours = useTeamHours(memberScope)
  const attendance = useTeamAttendance(memberScope)
  const workStatus = useTeamWorkStatus(memberScope)
  const meetings = useTeamMeetings(teamScope)

  const dateString = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })

  return (
    <div>
      {/* z-40 beats the overview table's sticky first column (z-20) */}
      <div className="sticky top-0 z-40 -mx-4 px-4 sm:-mx-6 sm:px-6 md:-mx-8 md:px-8 -mt-4 pt-4 sm:-mt-6 sm:pt-6 md:-mt-8 md:pt-8 pb-3 bg-surface border-b border-border">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1
              className="text-2xl text-ink"
              style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
            >
              {getGreeting()}, {user?.firstName}
            </h1>
            <p className="text-sm text-muted mt-1">
              {dateString}
              {selectedTeam && <span> · {selectedTeam.name}</span>}
            </p>
          </div>

          {canSeeSales && (
            <button
              type="button"
              onClick={() => navigate('/fiverr-dashboard')}
              className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-md border border-border bg-white text-ink hover:bg-warm transition-colors"
            >
              <BarChart3 size={14} className="text-muted" />
              Fiverr
            </button>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          {teams.length > 1 && (
            <PopoverSelect
              ariaLabel="Switch team"
              value={selectedTeamId}
              options={teamOptions}
              onChange={setSelectedTeamId}
            />
          )}

          <PopoverSelect
            ariaLabel="Filter by member"
            value={effectiveMemberId ?? ''}
            options={memberOptions}
            onChange={(id) => setMemberId(id || null)}
          />

          <div className="ml-auto">
            <PeriodSwitcher
              period={period}
              date={date}
              onPeriodChange={setPeriod}
              onDateChange={setDate}
            />
          </div>
        </div>
      </div>

      <div className="mt-6">
        {summary.isLoading || !summary.data ? (
          <KpiStripSkeleton />
        ) : (
          <KpiStrip summary={summary.data} period={period} />
        )}
      </div>

      <div className="mt-6">
        <PeopleOverviewPanel title="Team overview" emptyLabel="No team members to show." />
      </div>

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-6 items-start">
        <div className="flex flex-col gap-6 min-w-0">
          <PortfolioCard
            teamId={teamId}
            teamName={selectedTeam?.name}
            memberId={effectiveMemberId}
            className="lg:max-h-[520px]"
          />

          <TeamTasksBoard scope={memberScope} />

          <TeamBlockersCard scope={memberScope} className="lg:max-h-[520px]" />
        </div>

        <div className="flex flex-col gap-6">
          {capacity.isLoading || !capacity.data ? (
            <WidgetCard title="Team capacity">
              <DonutSkeleton />
            </WidgetCard>
          ) : (
            <CapacityDonut data={capacity.data} period={period} />
          )}

          {hours.isLoading || !hours.data ? (
            <WidgetCard title="Hours tracked" meta={PERIOD_LABEL[period]}>
              <RowsSkeleton rows={4} />
            </WidgetCard>
          ) : (
            <TeamHoursCard data={hours.data} period={period} />
          )}

          {workStatus.isLoading || !workStatus.data ? (
            <WidgetCard title="Work status">
              <RowsSkeleton rows={3} />
            </WidgetCard>
          ) : (
            <WorkStatusReviewCard
              rows={workStatus.data}
              benchManager={{
                teams,
                initialTeamId: teamId,
                initialMemberId: effectiveMemberId,
                initialPeriod: period === 'month' ? 'MONTH' : 'WEEK',
                initialDate: date,
              }}
            />
          )}

          {attendance.isLoading || !attendance.data ? (
            <WidgetCard title="Attendance">
              <RowsSkeleton rows={4} />
            </WidgetCard>
          ) : (
            <AttendanceCard data={attendance.data} />
          )}

          {meetings.isLoading ? (
            <WidgetCard title="Meetings">
              <RowsSkeleton rows={3} />
            </WidgetCard>
          ) : (
            <TeamMeetingsCard items={meetings.data ?? []} />
          )}
        </div>
      </div>
    </div>
  )
}
