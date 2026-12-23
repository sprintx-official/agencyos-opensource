import { useState, useEffect } from 'react'
import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { useNavigate, useSearchParams } from 'react-router'
import { useAuthStore } from '@/shared/lib/auth'
import { type MeetingInfo } from './types'
import { fetchMeetingList } from './api'
import { useMeetingUsers } from './hooks/use-meeting-lookups'
import { MeetingFormDialog } from './components/meeting-form-dialog'
import { ParticipantFilter } from './components/participant-filter'
import { MeetingVideoGrid } from './components/meeting-video-grid'
import { MeetingsPagination } from './components/meetings-pagination'
import { MeetingListCard } from './components/meeting-list-card'
import { MeetingSchedulesView } from './components/meeting-schedules-view'
import { MeetingAddMenu } from './components/meeting-add-menu'
import { QuickRecording } from './components/quick-recording'
import { canCreateManualMeeting, canCreateMeeting } from './components/meeting-permissions'
import { getMeetingTabs, MEETING_TAB_KEYS, type MeetingTabKey } from './components/meeting-tabs'
import { useTeamsQuery } from '@/features/teams/hooks/use-teams-query'
import { getMeetingListFilterParams } from './components/meeting-filter-params'
import {
  EMPTY_MEETING_FILTERS,
  getMeetingFilterState,
  hasMeetingFilters,
  setMeetingFilterSearchParams,
} from './components/meeting-filter-state'
import { MeetingFiltersPopover } from './components/meeting-filters-popover'
import { useMeetingFilterLookups } from './components/use-meeting-filter-lookups'
import { getMeetingDetailPath } from './components/meeting-video-navigation'

function meetingDateKey(iso: string) {
  const date = new Date(iso)
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`
}

function formatMeetingGroupDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  })
}

export function Meetings() {
  const navigate = useNavigate()
  const authUser = useAuthStore((s) => s.user)
  const [searchParams, setSearchParams] = useSearchParams()
  const initialFilterState = getMeetingFilterState(searchParams)
  const initialTab = searchParams.get('tab') as MeetingTabKey | null
  const [tab, setTab] = useState<MeetingTabKey>(
    initialTab && MEETING_TAB_KEYS.includes(initialTab) ? initialTab : 'all',
  )
  const [searchInput, setSearchInput] = useState(initialFilterState.search)
  const [searchQuery, setSearchQuery] = useState(initialFilterState.search)
  const [filters, setFilters] = useState(initialFilterState.filters)
  const [showCreate, setShowCreate] = useState(false)
  const [page, setPage] = useState(1)
  useEffect(() => {
    const legacyMeetingId = searchParams.get('id')
    if (legacyMeetingId) navigate(getMeetingDetailPath(legacyMeetingId), { replace: true })
  }, [navigate, searchParams])
  useEffect(() => {
    const t = setTimeout(() => setSearchQuery(searchInput), 300)
    return () => clearTimeout(t)
  }, [searchInput])
  useEffect(() => {
    setPage(1)
  }, [tab, searchQuery, filters])
  useEffect(() => {
    setSearchParams(
      (previous) =>
        setMeetingFilterSearchParams(previous, {
          search: searchQuery,
          filters,
        }),
      { replace: true },
    )
  }, [filters, searchQuery, setSearchParams])

  function handleTabChange(next: MeetingTabKey) {
    setTab(next)
    setSearchParams(
      (prev) => {
        const p = new URLSearchParams(prev)
        if (next === 'all') p.delete('tab')
        else p.set('tab', next)
        return p
      },
      { replace: true },
    )
  }

  const queryParams = () => {
    const p: Record<string, string> = {}
    if (tab === 'upcoming') p.upcoming = 'true'
    if (tab === 'past') p.past = 'true'
    if (tab === 'transcripts') p.hasTranscript = 'true'
    Object.assign(p, getMeetingListFilterParams({ search: searchQuery, filters }))
    p.page = String(page)
    return p
  }

  const { data: meetingsResp, isLoading } = useQuery({
    queryKey: ['meetings', { tab, search: searchQuery, filters, page }],
    queryFn: () => fetchMeetingList(queryParams()),
    enabled: tab !== 'videos' && tab !== 'schedules',
    placeholderData: keepPreviousData,
  })
  const meetings = meetingsResp?.data ?? []
  const pagination = meetingsResp?.pagination

  const { data: teamUsers = [] } = useMeetingUsers()
  const { data: teams = [] } = useTeamsQuery()
  const {
    clients,
    projects,
    contacts: participantContacts,
  } = useMeetingFilterLookups(filters.accountId, authUser?.role !== 'BUILDER')

  const tabs = getMeetingTabs(authUser?.role)
  const canAddManualMeeting = canCreateManualMeeting({ role: authUser?.role })
  const canAddMeeting = canCreateMeeting({ role: authUser?.role })
  const activeFilters = Boolean(searchQuery.trim()) || hasMeetingFilters(filters)

  function clearFilters() {
    setSearchInput('')
    setSearchQuery('')
    setFilters(EMPTY_MEETING_FILTERS)
  }

  return (
    <div className="space-y-4 lg:flex lg:h-[calc(100dvh-4rem)] lg:flex-col lg:overflow-hidden">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1
          className="text-2xl md:text-3xl text-ink leading-tight"
          style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
        >
          Meetings
        </h1>
        <div className="flex items-center gap-3">
          {tab !== 'schedules' && (
            <div className="relative flex-1 sm:flex-none">
              <svg
                className="absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                type="text"
                placeholder="Search meetings..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="pl-9 pr-4 py-1.5 text-sm border border-border rounded-lg bg-white focus:outline-none focus:border-ink/40 focus:ring-1 focus:ring-ink/10 placeholder:text-muted w-full sm:w-56 transition-all"
              />
            </div>
          )}
          <MeetingAddMenu canAddMeeting={canAddMeeting} onAddMeeting={() => setShowCreate(true)} />
        </div>
      </div>

      {canAddManualMeeting && <QuickRecording />}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex flex-wrap items-center gap-1">
          {tabs.map((t) => (
            <button
              key={t.key}
              onClick={() => handleTabChange(t.key)}
              className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${tab === t.key ? 'bg-ink text-surface' : 'text-muted hover:bg-warm'}`}
            >
              {t.label}
            </button>
          ))}
        </div>
        {tab !== 'schedules' && (
          <div className="flex flex-wrap items-center gap-3 sm:ml-auto">
            <ParticipantFilter
              users={teamUsers}
              teams={teams}
              contacts={participantContacts}
              value={filters.participantId || null}
              onChange={(participantId) =>
                setFilters((current) => ({ ...current, participantId: participantId ?? '' }))
              }
            />
            <MeetingFiltersPopover
              filters={filters}
              clients={clients}
              projects={projects}
              showClient={authUser?.role !== 'BUILDER'}
              searchActive={Boolean(searchQuery.trim())}
              onChange={setFilters}
              onClear={clearFilters}
            />
          </div>
        )}
      </div>

      <div className="lg:flex-1 lg:min-h-0 lg:overflow-hidden">
        {tab === 'schedules' ? (
          <div className="lg:h-full lg:overflow-y-auto lg:pr-1">
            <MeetingSchedulesView users={teamUsers} teams={teams} />
          </div>
        ) : tab === 'videos' ? (
          <div className="lg:h-full lg:overflow-y-auto lg:pr-1">
            <MeetingVideoGrid
              search={searchQuery}
              participantUserId={filters.participantId || null}
              filters={filters}
            />
          </div>
        ) : (
          <div className="lg:h-full lg:min-h-0">
            <div className="lg:flex lg:h-full lg:min-h-0 lg:flex-col">
              <div className="lg:flex-1 lg:min-h-0 lg:overflow-y-auto lg:pr-1">
                {isLoading ? (
                  <div className="flex items-center justify-center py-16">
                    <div className="w-6 h-6 border-2 border-border border-t-ink rounded-full animate-spin" />
                  </div>
                ) : meetings.length === 0 ? (
                  <div className="bg-white border border-border rounded-xl p-12 text-center">
                    <div className="w-12 h-12 rounded-full bg-warm flex items-center justify-center mx-auto mb-3">
                      <svg
                        width="20"
                        height="20"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        className="text-muted"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                        <line x1="16" y1="2" x2="16" y2="6" />
                        <line x1="8" y1="2" x2="8" y2="6" />
                        <line x1="3" y1="10" x2="21" y2="10" />
                      </svg>
                    </div>
                    <p className="text-sm font-medium text-ink mb-1">No meetings found</p>
                    <p className="text-xs text-muted">
                      {activeFilters
                        ? 'Try clearing or changing the current filters.'
                        : tab !== 'all'
                          ? 'Try switching to a different filter.'
                          : 'Add your first meeting to get started.'}
                    </p>
                    {activeFilters ? (
                      <button
                        type="button"
                        onClick={clearFilters}
                        className="mt-3 text-xs font-medium text-ink underline underline-offset-2"
                      >
                        Clear filters
                      </button>
                    ) : null}
                  </div>
                ) : (
                  <div className="overflow-hidden rounded-xl border border-border bg-white">
                    {Object.values(
                      meetings.reduce<Record<string, MeetingInfo[]>>((groups, meeting) => {
                        const key = meetingDateKey(meeting.startTime)
                        groups[key] = groups[key] ? [...groups[key], meeting] : [meeting]
                        return groups
                      }, {}),
                    ).map((group) => (
                      <section key={meetingDateKey(group[0].startTime)}>
                        <div className="flex items-center justify-between border-b border-border bg-surface px-3 py-2.5 sm:px-4">
                          <h2 className="text-sm font-semibold text-ink">
                            {formatMeetingGroupDate(group[0].startTime)}
                          </h2>
                          <span className="text-sm text-muted">
                            {group.length} {group.length === 1 ? 'meeting' : 'meetings'}
                          </span>
                        </div>
                        <div className="divide-y divide-border">
                          {group.map((m) => (
                            <MeetingListCard
                              key={m.id}
                              meeting={m}
                              isSelected={false}
                              onSelect={() => navigate(getMeetingDetailPath(m.id))}
                            />
                          ))}
                        </div>
                      </section>
                    ))}
                  </div>
                )}
              </div>

              {!isLoading && pagination && meetings.length > 0 && (
                <div className="lg:flex-none lg:border-t lg:border-border lg:bg-surface">
                  <MeetingsPagination
                    page={pagination.page}
                    totalPages={pagination.totalPages}
                    total={pagination.total}
                    limit={pagination.limit}
                    count={meetings.length}
                    onPageChange={setPage}
                  />
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <MeetingFormDialog open={showCreate} onClose={() => setShowCreate(false)} />
    </div>
  )
}
