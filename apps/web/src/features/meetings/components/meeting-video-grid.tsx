import { useQuery } from '@tanstack/react-query'
import { fetchMeetingList } from '../api'
import { MeetingVideoCard } from './meeting-video-card'
import { getMeetingVideoGridParams } from './meeting-filter-params'
import type { MeetingFilters } from './meeting-filter-state'

interface MeetingVideoGridProps {
  search: string
  participantUserId: string | null
  filters?: MeetingFilters
}

export function MeetingVideoGrid({ search, participantUserId, filters }: MeetingVideoGridProps) {
  const { data: meetings = [], isLoading } = useQuery({
    queryKey: ['meetings', { tab: 'videos', search, participantUserId, filters }],
    queryFn: async () =>
      (await fetchMeetingList(getMeetingVideoGridParams({ search, participantUserId, filters })))
        .data,
  })

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="w-6 h-6 border-2 border-border border-t-ink rounded-full animate-spin" />
      </div>
    )
  }

  if (meetings.length === 0) {
    return (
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
            <polygon points="23 7 16 12 23 17 23 7" />
            <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
          </svg>
        </div>
        <p className="text-sm font-medium text-ink mb-1">No meeting videos yet</p>
        <p className="text-xs text-muted">Upload a recording on a meeting to see it here.</p>
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-4 gap-y-6">
      {meetings.map((m) => (
        <MeetingVideoCard key={m.id} meeting={m} sourceTab="videos" />
      ))}
    </div>
  )
}
