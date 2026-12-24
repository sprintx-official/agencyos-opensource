import { useRef, useState, type FormEvent } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router'
import { Bot, ArrowUpRight } from 'lucide-react'
import { toast } from 'sonner'
import type { QuickMeetingRecordingResponse } from '@agencyos/types'
import { quickMeetingRecordingSchema } from '@agencyos/validation'
import { requestQuickRecording } from '../api'
import { useRecorderAvailability, recorderBusyMessage } from '../hooks/use-recorder-availability'
import { ExternalRecordingControls } from './external-recording-controls'
import { getMeetingDetailPath } from './meeting-video-navigation'

const names = { GOOGLE_MEET: 'Google Meet', ZOOM: 'Zoom', TEAMS: 'Teams' }
const validationId = '00000000-0000-4000-8000-000000000000'

export function QuickRecording() {
  const client = useQueryClient()
  const [link, setLink] = useState('')
  const [unconfirmed, setUnconfirmed] = useState(false)
  const [meeting, setMeeting] = useState<QuickMeetingRecordingResponse['meeting'] | null>(null)
  const attempt = useRef<{ meetingLink: string; requestId: string } | null>(null)
  const submitting = useRef(false)
  const configuration = useRecorderAvailability()
  const parsed = quickMeetingRecordingSchema.safeParse({
    meetingLink: link,
    requestId: validationId,
  })
  const mutation = useMutation({
    mutationFn: requestQuickRecording,
    onSuccess: (value) => {
      client.setQueryData(['external-meeting-recording', value.meeting.id], {
        enabled: value.enabled,
        recording: value.recording,
      })
      configuration.refresh()
      setUnconfirmed(false)
      setMeeting(value.meeting)
      setLink('')
      attempt.current = null
      void client.invalidateQueries({ queryKey: ['meetings'] })
      toast.success('Recording bot requested. The host may need to admit it.')
    },
    onError: (error: unknown) => {
      configuration.refresh(error)
      const response = error as {
        response?: { status?: number; data?: { error?: { message?: string } } }
      }
      setUnconfirmed(!response.response || (response.response.status ?? 0) >= 500)
      toast.error(
        response.response?.data?.error?.message ||
          'Failed to send the recording bot. You can retry.',
      )
    },
  })
  const canRecover =
    unconfirmed && parsed.success && attempt.current?.meetingLink === parsed.data.meetingLink
  const disabled =
    !configuration.data?.enabled ||
    (configuration.data.busy && !canRecover) ||
    configuration.isError ||
    !parsed.success ||
    mutation.isPending
  const helper = configuration.isPending
    ? 'Checking recorder…'
    : configuration.isError
      ? 'Unable to check the recorder. Try checking again.'
      : !configuration.data?.enabled
        ? 'External recording is not configured'
        : canRecover
          ? 'Your last request could not be confirmed. Check it to recover recording controls.'
          : configuration.data.busy
            ? recorderBusyMessage
            : link.trim() && !parsed.success
              ? 'Paste a valid Google Meet, Zoom, or Teams join link'
              : parsed.success
                ? `${names[parsed.data.platform]} detected. The host may need to admit the recording bot.`
                : 'Already in a call? Paste its link to record video, audio and screen sharing.'

  const idle = helper.startsWith('Already in a call')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (disabled || submitting.current || !parsed.success) return
    submitting.current = true
    const meetingLink = parsed.data.meetingLink
    if (attempt.current?.meetingLink !== meetingLink) {
      attempt.current = { meetingLink, requestId: crypto.randomUUID() }
    }
    try {
      await mutation.mutateAsync(attempt.current)
    } catch {
      return
    } finally {
      submitting.current = false
    }
  }

  return (
    <section aria-label="Record a meeting now" className="shrink-0 space-y-3">
      <div className="rounded-xl border border-border bg-white px-3 py-2">
        <form onSubmit={submit} className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <h2 className="flex shrink-0 items-center gap-2 text-sm font-semibold text-ink">
            <Bot className="size-4" /> Record a meeting now
          </h2>
          <label htmlFor="quick-meeting-link" className="sr-only">
            Meeting link
          </label>
          <input
            id="quick-meeting-link"
            type="url"
            value={link}
            onChange={(event) => setLink(event.target.value)}
            placeholder="Paste a Google Meet, Zoom, or Teams link"
            maxLength={4096}
            disabled={mutation.isPending}
            aria-describedby="quick-meeting-help"
            className="min-w-0 flex-1 rounded-lg border border-border px-3 py-1.5 text-sm text-ink outline-none placeholder:text-muted focus:border-ink/40 focus:ring-1 focus:ring-ink/10 disabled:opacity-50"
          />
          <button
            data-manage="meetings"
            type="submit"
            disabled={disabled}
            className="shrink-0 rounded-lg bg-ink px-3 py-1.5 text-sm font-medium text-white disabled:opacity-40"
          >
            {mutation.isPending
              ? 'Sending bot…'
              : canRecover
                ? 'Check recording request'
                : 'Send recording bot'}
          </button>
        </form>
        <p
          id="quick-meeting-help"
          role="status"
          className={idle ? 'sr-only' : 'mt-1.5 text-xs text-muted'}
        >
          {helper}
          {configuration.isError && (
            <button
              type="button"
              onClick={() => void configuration.refetch()}
              className="ml-2 text-ink underline"
            >
              Check again
            </button>
          )}
        </p>
      </div>
      {meeting && (
        <div className="space-y-2">
          <ExternalRecordingControls meeting={meeting} canManage />
          <Link
            to={getMeetingDetailPath(meeting.id)}
            className="inline-flex items-center gap-1 text-xs font-medium text-ink underline"
          >
            Open meeting <ArrowUpRight className="size-3" />
          </Link>
        </div>
      )}
    </section>
  )
}
