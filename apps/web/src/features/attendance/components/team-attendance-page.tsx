import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { useAuthStore } from '@/shared/lib/auth'
import { DailyView } from './daily-view'
import { WeeklyView } from './weekly-view'
import { MonthlyView } from './monthly-view'
import { AttendanceTrackingTab } from './attendance-tracking-tab'
import { HolidaysTab } from './holidays-tab'
import { YearlyView } from './yearly-view'
import { ShiftsTab } from './shifts-tab'
import { MyAttendanceTab } from './my-attendance-tab'
import { TeamStatsCard, TeamSideWidgets } from './team-overview-panel'
import { LeavesTab } from '@/features/leaves/components/leaves-tab'
import { useTeamsQuery } from '@/features/teams/hooks/use-teams-query'
import { BenchManagementPanel } from '@/features/work-status/components/bench-management-panel'
import { localDateStr } from './date-helpers'

type Tab =
  | 'me'
  | 'attendance'
  | 'leaves'
  | 'daily'
  | 'weekly'
  | 'monthly'
  | 'yearly'
  | 'tracking'
  | 'holidays'
  | 'bench'
  | 'shifts'

const TAB_LABELS: Record<Tab, string> = {
  me: 'My Attendance',
  attendance: 'Attendance',
  leaves: 'Leaves',
  daily: 'Daily',
  weekly: 'Weekly',
  monthly: 'Monthly',
  yearly: 'Yearly',
  holidays: 'Holidays',
  tracking: 'Tracking',
  bench: 'Bench',
  shifts: 'Shifts',
}

function todayStr(): string {
  return localDateStr(new Date())
}

function weekStartFromDate(d: Date): string {
  const day = d.getDay()
  const monday = new Date(d)
  monday.setDate(d.getDate() - ((day + 6) % 7))
  return localDateStr(monday)
}

function monthFromDate(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  return `${y}-${m}`
}

function shiftDate(s: string, deltaDays: number): string {
  const [y, m, day] = s.split('-').map(Number)
  const d = new Date(y, m - 1, day + deltaDays)
  return localDateStr(d)
}

function shiftMonth(s: string, deltaMonths: number): string {
  const [y, m] = s.split('-').map(Number)
  const d = new Date(Date.UTC(y, m - 1 + deltaMonths, 1))
  return d.toISOString().slice(0, 7)
}

export function TeamAttendancePage() {
  const role = useAuthStore((s) => s.user?.role)
  const canSeeTeam = role === 'OWNER' || role === 'HR'

  const tabs: Tab[] = canSeeTeam
    ? role === 'HR'
      ? [
          'me',
          'leaves',
          'daily',
          'weekly',
          'monthly',
          'yearly',
          'holidays',
          'tracking',
          'bench',
          'shifts',
        ]
      : ['daily', 'weekly', 'monthly', 'yearly', 'holidays', 'tracking', 'bench', 'shifts']
    : ['attendance', 'leaves']

  const [searchParams, setSearchParams] = useSearchParams()
  const requestedTab = searchParams.get('tab') as Tab | null
  const tab: Tab =
    requestedTab && tabs.includes(requestedTab) ? requestedTab : canSeeTeam ? 'daily' : 'attendance'

  const setTab = (next: Tab) => {
    const params = new URLSearchParams(searchParams)
    params.set('tab', next)
    setSearchParams(params, { replace: true })
  }

  const [day, setDay] = useState(todayStr())
  const [week, setWeek] = useState(weekStartFromDate(new Date()))
  const [month, setMonth] = useState(monthFromDate(new Date()))
  const teams = useTeamsQuery(canSeeTeam && tab === 'bench')

  const isPersonalTab = tab === 'me' || tab === 'attendance' || tab === 'leaves'
  const showSideWidgets =
    canSeeTeam &&
    tab !== 'shifts' &&
    tab !== 'bench' &&
    tab !== 'yearly' &&
    tab !== 'holidays' &&
    tab !== 'tracking' &&
    !isPersonalTab

  return (
    <div>
      <h1
        className="text-2xl text-ink mb-1 shrink-0"
        style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
      >
        {canSeeTeam ? 'Team Attendance' : 'Employee Portal'}
      </h1>
      <p className="text-sm text-muted mb-5">
        {canSeeTeam
          ? 'Daily, weekly, monthly, and yearly attendance and leave records.'
          : 'Your personal workspace.'}
      </p>

      <div
        className={
          showSideWidgets
            ? 'grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_20rem] lg:grid-rows-[auto_auto_1fr] lg:items-start'
            : 'grid grid-cols-1 gap-5'
        }
      >
        {showSideWidgets && (
          <div className="lg:col-start-2 lg:row-start-1">
            <TeamStatsCard />
          </div>
        )}

        <div
          className={
            showSideWidgets ? 'min-w-0 lg:col-start-1 lg:row-start-1 lg:row-span-3' : 'min-w-0'
          }
        >
          <div className="flex items-center justify-between gap-3 mb-4 flex-wrap">
            <div className="inline-flex max-w-full flex-wrap gap-0.5 rounded-lg bg-warm p-1">
              {tabs.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTab(t)}
                  className={`rounded-md px-4 py-1.5 text-sm font-medium transition cursor-pointer ${
                    tab === t ? 'bg-white text-ink shadow-sm' : 'text-muted hover:text-ink'
                  }`}
                >
                  {TAB_LABELS[t]}
                </button>
              ))}
            </div>
          </div>

          {(tab === 'me' || tab === 'attendance') && <MyAttendanceTab />}
          {tab === 'leaves' && <LeavesTab />}
          {tab === 'daily' && (
            <DailyView
              date={day}
              onPrev={() => setDay((d) => shiftDate(d, -1))}
              onNext={() => setDay((d) => shiftDate(d, 1))}
            />
          )}
          {tab === 'weekly' && (
            <WeeklyView
              weekStart={week}
              onPrev={() => setWeek((w) => shiftDate(w, -7))}
              onNext={() => setWeek((w) => shiftDate(w, 7))}
            />
          )}
          {tab === 'monthly' && (
            <MonthlyView
              month={month}
              onPrev={() => setMonth((m) => shiftMonth(m, -1))}
              onNext={() => setMonth((m) => shiftMonth(m, 1))}
            />
          )}
          {tab === 'yearly' && <YearlyView team />}
          {tab === 'holidays' && <HolidaysTab />}
          {tab === 'tracking' && <AttendanceTrackingTab />}
          {tab === 'bench' && (
            <BenchManagementPanel teams={teams.data ?? []} isLoading={teams.isLoading} />
          )}
          {tab === 'shifts' && <ShiftsTab />}
        </div>

        {showSideWidgets && (
          <aside className="min-w-0 lg:col-start-2 lg:row-start-2">
            <TeamSideWidgets />
          </aside>
        )}
      </div>
    </div>
  )
}
