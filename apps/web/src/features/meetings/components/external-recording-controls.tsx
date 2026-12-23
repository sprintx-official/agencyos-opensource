import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bot, CircleStop, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import type { ExternalRecordingState } from '@agencyos/types'
import { externalMeetingLinkSchema } from '@agencyos/validation'
import { extractErrorMessage } from '@/shared/lib/api'
import { fetchExternalRecording, manageExternalRecording } from '../api'
import { useClickOutside } from '@/shared/hooks/use-click-outside'
import { useClampToViewport } from '@/shared/hooks/use-clamp-to-viewport'
import { useRecorderAvailability, recorderBusyMessage } from '../hooks/use-recorder-availability'
import type { MeetingInfo } from '../types'

const labels: Record<ExternalRecordingState, string> = {
  requested: 'Recording bot requested',
  joining: 'Joining meeting',
  waiting_room: 'Waiting for host admission',
  joined_not_recording: 'Joined · waiting to record',
  joined_recording: 'Recording video, audio and screen share',
  joined_recording_paused: 'Recording paused',
  joined_recording_permission_denied: 'Host has not allowed recording',
  leaving: 'Stopping recording bot',
  post_processing: 'Preparing recording',
  importing: 'Saving recording to AgencyOS',
  completed: 'Recording saved',
  failed: 'Recording failed',
}

type Props = {
  meeting: Pick<MeetingInfo, 'id' | 'platform' | 'meetingLink'> & {
    recordingStorageKey?: string | null
  }
  canManage: boolean
}

export function ExternalRecordingControls(props: Props) {
  if (!['ZOOM', 'GOOGLE_MEET', 'TEAMS'].includes(props.meeting.platform)) return null
  return <RecordingControls {...props} />
}

function RecordingControls({ meeting, canManage }: Props) {
  const queryClient = useQueryClient()
  const availability = useRecorderAvailability(canManage)
  const queryKey = ['external-meeting-recording', meeting.id]
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const adjusted = useClampToViewport(menuRef, menu)
  useClickOutside(menuRef, () => setMenu(null))
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey,
    queryFn: () => fetchExternalRecording(meeting.id),
    refetchInterval: (query) => {
      const value = query.state.data
      return value?.enabled &&
        value.recording &&
        !['completed', 'failed'].includes(value.recording.state)
        ? 3000
        : false
    },
  })
  const recording = data?.recording
  const state = recording?.state
  useEffect(() => {
    if (state !== 'completed') return
    queryClient.invalidateQueries({ queryKey: ['meetings'] })
    queryClient.invalidateQueries({ queryKey: ['meeting-recording-url', meeting.id] })
    queryClient.invalidateQueries({ queryKey: ['account-workspace', 'meetings'] })
  }, [state, meeting.id, queryClient])
  useEffect(() => {
    if (!menu) return
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenu(null)
    }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [menu])
  const mutation = useMutation({
    mutationFn: (action: 'send' | 'stop' | 'retry') => manageExternalRecording(meeting.id, action),
    onSuccess: (value, action) => {
      availability.refresh()
      queryClient.setQueryData(queryKey, value)
      toast.success(
        action === 'stop'
          ? 'Bot stop requested'
          : action === 'retry'
            ? 'Recording import retry requested'
            : 'Recording bot requested',
      )
    },
    onError: (error: unknown) => {
      availability.refresh(error)
      toast.error(extractErrorMessage(error, 'Failed to manage recording bot'))
    },
  })
  if (!canManage && !recording) return null
  const validLink = externalMeetingLinkSchema.safeParse({
    platform: meeting.platform,
    meetingLink: meeting.meetingLink,
  }).success
  const canStop =
    state && !['completed', 'failed', 'leaving', 'importing', 'post_processing'].includes(state)
  const action = recording?.canRetryImport ? 'retry' : canStop ? 'stop' : 'send'
  const actionLabel =
    action === 'retry'
      ? 'Retry recording import'
      : action === 'stop'
        ? 'Stop recording bot'
        : state === 'failed'
          ? 'Send bot again'
          : 'Send recording bot'
  const actionable = !state || state === 'failed' || canStop
  const disabled =
    mutation.isPending ||
    !data?.enabled ||
    isLoading ||
    isError ||
    (action === 'send' &&
      (!validLink ||
        Boolean(meeting.recordingStorageKey) ||
        availability.isPending ||
        availability.isError ||
        !availability.data?.enabled ||
        availability.data.busy))
  const helper =
    action === 'send' && canManage && availability.data?.busy
      ? recorderBusyMessage
      : action === 'send' && canManage && availability.isError
        ? 'Unable to check recorder availability. Try again shortly.'
        : isError
          ? 'Unable to check recording status'
          : !data?.enabled && !isLoading
            ? 'External recording is not configured'
            : !validLink
              ? 'Add a valid meeting link for this platform to send the bot'
              : meeting.recordingStorageKey && !recording
                ? 'This meeting already has a recording'
                : 'The host may need to admit the bot and allow recording. Transcription runs after the recording is saved.'
  const Icon = action === 'stop' ? CircleStop : action === 'retry' ? RefreshCw : Bot
  const select = () => {
    setMenu(null)
    mutation.mutate(action)
  }

  return (
    <section
      className="rounded-xl border border-border bg-white p-5"
      aria-label="External meeting recording"
      onContextMenu={(event) => {
        if (!canManage || !actionable) return
        event.preventDefault()
        setMenu({ x: event.clientX, y: event.clientY })
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
            <Bot className="size-4" />
            Meeting recorder
          </h2>
          <p role="status" className="mt-1 text-sm text-muted">
            {isLoading
              ? 'Checking recorder…'
              : state
                ? labels[state]
                : 'Record this external meeting'}
          </p>
        </div>
        {canManage && actionable && (
          <button
            type="button"
            disabled={disabled}
            onClick={select}
            className="inline-flex items-center gap-2 rounded-lg bg-ink px-4 py-2 text-sm font-medium text-white disabled:opacity-40"
          >
            <Icon className="size-4" />
            {mutation.isPending ? 'Requesting…' : actionLabel}
          </button>
        )}
        {isError && (
          <button type="button" onClick={() => refetch()} className="text-sm text-ink underline">
            Check again
          </button>
        )}
      </div>
      <p className="mt-3 text-xs text-muted">{helper}</p>
      {recording?.error && <p className="mt-2 text-xs text-destructive">{recording.error}</p>}
      {menu && canManage && actionable && (
        <div
          ref={menuRef}
          role="menu"
          className="fixed z-50 w-56 rounded-lg border border-border bg-white p-1 shadow-lg"
          style={{ left: adjusted?.left ?? menu.x, top: adjusted?.top ?? menu.y }}
        >
          <button
            type="button"
            role="menuitem"
            disabled={disabled}
            onClick={select}
            className="w-full rounded-md px-3 py-2 text-left text-sm text-ink hover:bg-warm disabled:opacity-40"
          >
            {actionLabel}
          </button>
        </div>
      )}
    </section>
  )
}
