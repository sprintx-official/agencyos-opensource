import { useEffect, useRef } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useParams, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { fetchMeeting } from '../api'
import { CompletedMeetingContent } from './completed-meeting-content'
import { UpcomingMeetingDetail } from './upcoming-meeting-detail'
import { getMeetingDetailBackPath } from './meeting-video-navigation'
import { getMeetingDetailViewState } from './upcoming-meeting-state'

export function MeetingDetailPage() {
  const { id } = useParams()
  const [searchParams] = useSearchParams()
  const source = searchParams.get('from')
  const previousStatus = useRef<string | null | undefined>(undefined)
  const { data: meeting, isLoading } = useQuery({
    queryKey: ['meetings', id],
    queryFn: () => fetchMeeting(id as string),
    enabled: !!id,
    refetchInterval: (query) =>
      query.state.data?.transcriptStatus === 'PROCESSING' ? 5000 : false,
  })

  useEffect(() => {
    const status = meeting?.transcriptStatus
    if (previousStatus.current === 'PROCESSING' && status === 'READY') {
      toast.success('Transcript generated')
    } else if (previousStatus.current === 'PROCESSING' && status === 'FAILED') {
      toast.error('Transcript generation failed')
    }
    previousStatus.current = status
  }, [meeting?.transcriptStatus])

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-border border-t-ink" />
      </div>
    )
  }

  if (!meeting) {
    return (
      <div className="mx-auto max-w-lg rounded-xl border border-border bg-white p-12 text-center">
        <p className="mb-1 text-sm font-medium text-ink">Meeting not found</p>
        <p className="mb-4 text-xs text-muted">
          It may have been removed or you don&apos;t have access to it.
        </p>
        <Link
          to={getMeetingDetailBackPath(source)}
          className="text-xs font-medium text-ink hover:underline"
        >
          ← Back to meetings
        </Link>
      </div>
    )
  }

  if (getMeetingDetailViewState(meeting) === 'upcoming') {
    return <UpcomingMeetingDetail meeting={meeting} source={source} />
  }

  return <CompletedMeetingContent meeting={meeting} source={source} />
}
