import { useEffect, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router'
import { ArrowLeft, CalendarPlus, Clock3, Headphones, Pencil, Video } from 'lucide-react'
import { toast } from 'sonner'
import { EntityDetailMoreMenu } from '@/shared/components/entity-detail-more-menu'
import { extractErrorMessage } from '@/shared/lib/api'
import { useAuthStore } from '@/shared/lib/auth'
import { useHuddleLobby } from '@/features/calls/hooks/use-huddle'
import {
  formatDate,
  formatDuration,
  formatTimeRange,
  meetingTypeLabels,
  platformLabels,
  type MeetingInfo,
} from '../types'
import { deleteMeeting, joinScheduledMeetingHuddle } from '../api'
import { MeetingSeriesActions } from './meeting-series-actions'
import { MeetingFormDialog } from './meeting-form-dialog'
import { canManageMeeting } from './meeting-permissions'
import { getMeetingDetailBackPath } from './meeting-video-navigation'
import {
  createMeetingCalendarFile,
  getUpcomingJoinState,
  getUpcomingTimingLabel,
  type UpcomingMeetingJoinState,
} from './upcoming-meeting-state'
import { UpcomingMeetingAttendees } from './upcoming-meeting-attendees'
import { MeetingHeaderActions, MeetingWorkspace } from './meeting-workspace'
import { ExternalRecordingControls } from './external-recording-controls'
import { usePolicy } from '@/shared/hooks/use-policy'

interface UpcomingMeetingViewProps {
  meeting: MeetingInfo
  source: string | null
  timingLabel: string
  joinState: UpcomingMeetingJoinState
  isJoining: boolean
  canManage: boolean
  onJoin: () => void
  onCopyLink: () => void
  onAddToCalendar: () => void
  onEdit: () => void
  onDelete: () => void
}

function JoinAction({
  meeting,
  joinState,
  isJoining,
  onJoin,
  className = '',
}: Pick<UpcomingMeetingViewProps, 'meeting' | 'joinState' | 'isJoining' | 'onJoin'> & {
  className?: string
}) {
  const classes = `inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-ink px-5 text-sm font-semibold text-white transition-colors hover:bg-ink/90 ${className}`
  if (joinState.kind === 'external' && meeting.meetingLink) {
    return (
      <a href={meeting.meetingLink} target="_blank" rel="noreferrer" className={classes}>
        <Video className="size-4" />
        {joinState.label}
      </a>
    )
  }

  const disabled = joinState.kind !== 'huddle' || isJoining
  return (
    <button
      type="button"
      onClick={onJoin}
      disabled={disabled}
      className={`${classes} disabled:cursor-not-allowed disabled:bg-ink/25`}
    >
      <Headphones className="size-4" />
      {isJoining ? 'Joining...' : joinState.label}
    </button>
  )
}

export function UpcomingMeetingView({
  meeting,
  source,
  timingLabel,
  joinState,
  isJoining,
  canManage,
  onJoin,
  onCopyLink,
  onAddToCalendar,
  onEdit,
  onDelete,
}: UpcomingMeetingViewProps) {
  const agenda = meeting.schedule?.agendaText || meeting.sessionLabel
  const moreActions = [
    { label: 'Add to calendar', icon: CalendarPlus, onSelect: onAddToCalendar },
    ...(canManage && !meeting.scheduleId
      ? [{ label: 'Edit meeting', icon: Pencil, onSelect: onEdit }]
      : []),
  ]

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-24 md:pb-0">
      <Link
        to={getMeetingDetailBackPath(source)}
        className="inline-flex items-center gap-2 text-sm text-muted transition-colors hover:text-ink"
      >
        <ArrowLeft className="size-4" />
        Back to meetings
      </Link>

      <header className="border-b border-border pb-6">
        <div className="flex items-start gap-4">
          <div className="min-w-0 flex-1">
            <div className="mb-3 flex items-center gap-2">
              <span className="rounded-full bg-tag-blue px-2.5 py-1 text-[11px] font-semibold text-tag-blue-text">
                Upcoming
              </span>
              {timingLabel && (
                <span className="text-sm font-medium text-accent">{timingLabel}</span>
              )}
            </div>
            <h1
              className="text-3xl leading-tight text-ink md:text-4xl"
              style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
            >
              {meeting.title}
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
              <span>{formatDate(meeting.startTime)}</span>
              <span className="text-border">·</span>
              <span>{formatTimeRange(meeting.startTime, meeting.endTime)}</span>
              <span className="text-border">·</span>
              <span>{formatDuration(meeting.startTime, meeting.endTime)}</span>
            </div>
            <MeetingHeaderActions
              meeting={meeting}
              canManage={canManage}
              className="mt-4 md:hidden"
            />
          </div>

          <div className="hidden items-start gap-2 md:flex">
            <MeetingHeaderActions meeting={meeting} canManage={canManage} />
            <div className="text-right">
              <JoinAction
                meeting={meeting}
                joinState={joinState}
                isJoining={isJoining}
                onJoin={onJoin}
              />
              {joinState.helper && (
                <p className="mt-1.5 max-w-56 text-xs text-muted">{joinState.helper}</p>
              )}
            </div>
            <EntityDetailMoreMenu
              entityLabel="meeting"
              onCopy={onCopyLink}
              actions={moreActions}
              canDelete={canManage && !meeting.scheduleId}
              onDelete={onDelete}
            />
          </div>
        </div>
        {meeting.scheduleId && <MeetingSeriesActions meeting={meeting} source={source} />}
      </header>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.7fr)_minmax(18rem,1fr)]">
        <div className="space-y-5">
          <ExternalRecordingControls meeting={meeting} canManage={canManage} />
          <MeetingWorkspace
            meeting={{ ...meeting, agendaText: meeting.agendaText ?? agenda }}
            canManage={canManage}
          />

          {(meeting.account || meeting.project) && (
            <section className="rounded-xl border border-border bg-white p-5 md:p-6">
              <h2 className="mb-4 text-sm font-semibold text-ink">Context</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                {meeting.account && (
                  <div>
                    <p className="text-xs text-muted">Client</p>
                    <Link
                      to={`/accounts/${meeting.account.id}`}
                      className="mt-1 block text-sm font-medium text-ink hover:underline"
                    >
                      {meeting.account.name}
                    </Link>
                  </div>
                )}
                {meeting.project && (
                  <div>
                    <p className="text-xs text-muted">Project</p>
                    <Link
                      to={`/projects/${meeting.project.id}`}
                      className="mt-1 block text-sm font-medium text-ink hover:underline"
                    >
                      {meeting.project.name}
                    </Link>
                  </div>
                )}
              </div>
            </section>
          )}
        </div>

        <aside className="space-y-5">
          <UpcomingMeetingAttendees attendees={meeting.attendees || []} />
          <section className="rounded-xl border border-border bg-white p-5">
            <h2 className="mb-4 text-sm font-semibold text-ink">Meeting information</h2>
            <dl className="space-y-3 text-sm">
              <div className="flex items-center justify-between gap-4">
                <dt className="flex items-center gap-2 text-muted">
                  <Video className="size-4" />
                  Platform
                </dt>
                <dd className="font-medium text-ink">
                  {platformLabels[meeting.platform] || meeting.platform}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="flex items-center gap-2 text-muted">
                  <Clock3 className="size-4" />
                  Duration
                </dt>
                <dd className="font-medium text-ink">
                  {formatDuration(meeting.startTime, meeting.endTime)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-muted">Type</dt>
                <dd className="text-right font-medium text-ink">
                  {meetingTypeLabels[meeting.meetingType] || meeting.meetingType}
                </dd>
              </div>
            </dl>
          </section>
        </aside>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-white/95 px-3 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur md:hidden">
        <div className="mx-auto flex max-w-6xl items-center gap-2">
          <JoinAction
            meeting={meeting}
            joinState={joinState}
            isJoining={isJoining}
            onJoin={onJoin}
            className="flex-1"
          />
          <EntityDetailMoreMenu
            entityLabel="meeting"
            onCopy={onCopyLink}
            actions={moreActions}
            canDelete={canManage && !meeting.scheduleId}
            onDelete={onDelete}
          />
        </div>
      </div>
    </div>
  )
}

export function UpcomingMeetingDetail({
  meeting,
  source,
}: {
  meeting: MeetingInfo
  source: string | null
}) {
  const { meetingEarlyJoinMinutes } = usePolicy()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const openHuddleLobby = useHuddleLobby()
  const authUser = useAuthStore((state) => state.user)
  const [now, setNow] = useState(() => new Date())
  const [editing, setEditing] = useState(false)

  useEffect(() => {
    const interval = window.setInterval(() => setNow(new Date()), 30_000)
    return () => window.clearInterval(interval)
  }, [])

  const joinMutation = useMutation({
    mutationFn: () => joinScheduledMeetingHuddle(meeting.id),
    onSuccess: (data) => {
      openHuddleLobby(data.conversationId, data.huddleId)
      queryClient.invalidateQueries({ queryKey: ['meetings'] })
    },
    onError: (error: unknown) =>
      toast.error(extractErrorMessage(error, 'Failed to join meeting huddle')),
  })
  const deleteMutation = useMutation({
    mutationFn: () => deleteMeeting(meeting.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['meetings'] })
      toast.success('Meeting deleted')
      navigate(getMeetingDetailBackPath(source))
    },
    onError: (error: unknown) =>
      toast.error(extractErrorMessage(error, 'Failed to delete meeting')),
  })

  const canManage = canManageMeeting({
    userId: authUser?.id,
    role: authUser?.role,
    createdById: meeting.createdById,
  })
  const joinState = getUpcomingJoinState(meeting, now, meetingEarlyJoinMinutes)

  function copyMeetingLink() {
    const link = meeting.meetingLink || window.location.href
    navigator.clipboard.writeText(link).then(
      () => toast.success('Meeting link copied'),
      () => toast.error('Failed to copy meeting link'),
    )
  }

  function addToCalendar() {
    const file = createMeetingCalendarFile(meeting)
    const url = URL.createObjectURL(new Blob([file.content], { type: 'text/calendar' }))
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = file.filename
    anchor.click()
    URL.revokeObjectURL(url)
  }

  return (
    <>
      <UpcomingMeetingView
        meeting={meeting}
        source={source}
        timingLabel={getUpcomingTimingLabel(meeting, now)}
        joinState={joinState}
        isJoining={joinMutation.isPending}
        canManage={canManage}
        onJoin={() => joinMutation.mutate()}
        onCopyLink={copyMeetingLink}
        onAddToCalendar={addToCalendar}
        onEdit={() => setEditing(true)}
        onDelete={() => deleteMutation.mutate()}
      />
      {editing && <MeetingFormDialog open meeting={meeting} onClose={() => setEditing(false)} />}
    </>
  )
}
