import { useEffect, useState } from 'react'
import { Mic, Play, Square } from 'lucide-react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { extractErrorMessage } from '@/shared/lib/api'
import { useAudioRecorder } from '@/shared/hooks/use-audio-recorder'
import type { MeetingInfo } from '../types'
import { endMeeting, startMeeting } from '../api'
import { uploadMeetingRecording } from '../meeting-recording-upload'
import { AgendaChecklist, NotesEditor } from './meeting-workspace-editors'
import { canRecordMeetingAudio } from './meeting-workspace-state'

function formatRuntime(seconds: number) {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const secs = seconds % 60
  return [hours, minutes, secs].map((value) => String(value).padStart(2, '0')).join(':')
}

function elapsedSeconds(meeting: MeetingInfo, now: number) {
  if (!meeting.actualStartTime) return 0
  const end = meeting.actualEndTime ? new Date(meeting.actualEndTime).getTime() : now
  return Math.max(0, Math.floor((end - new Date(meeting.actualStartTime).getTime()) / 1000))
}

function Runtime({ meeting }: { meeting: MeetingInfo }) {
  const [now, setNow] = useState(Date.now())
  const active = Boolean(meeting.actualStartTime && !meeting.actualEndTime)
  useEffect(() => {
    if (!active) return
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [active])

  return (
    <section className="rounded-xl border border-border bg-ink p-5 text-white md:p-6">
      <p className="text-[11px] uppercase tracking-wider text-white/55">Actual runtime</p>
      <p className="mt-1 font-mono text-3xl tracking-tight">
        {formatRuntime(elapsedSeconds(meeting, now))}
      </p>
      <p className="mt-3 text-xs text-white/60">
        {meeting.actualEndTime
          ? 'Meeting completed'
          : active
            ? 'Meeting in progress'
            : 'Start when the meeting begins'}
      </p>
    </section>
  )
}

export function MeetingHeaderActions({
  meeting,
  canManage,
  className = '',
}: {
  meeting: MeetingInfo
  canManage: boolean
  className?: string
}) {
  const queryClient = useQueryClient()
  const recorder = useAudioRecorder()
  const [uploading, setUploading] = useState(false)
  const active = Boolean(meeting.actualStartTime && !meeting.actualEndTime)
  const canRecord = canRecordMeetingAudio({
    canManage,
    hasRecording: Boolean(meeting.recordingStorageKey),
    platform: meeting.platform,
  })
  const runtimeMutation = useMutation({
    mutationFn: () => (active ? endMeeting(meeting.id) : startMeeting(meeting.id)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['meetings', meeting.id] })
      queryClient.invalidateQueries({ queryKey: ['meetings'] })
      toast.success(active ? 'Meeting ended' : 'Meeting started')
    },
    onError: (error: unknown) => {
      toast.error(extractErrorMessage(error, 'Could not update meeting runtime'))
    },
  })

  async function stopAndUpload() {
    const blob = await recorder.stopRecording()
    if (!blob) return
    setUploading(true)
    try {
      const file = new File([blob], `meeting-${meeting.id}.webm`, {
        type: blob.type || 'audio/webm',
      })
      await uploadMeetingRecording({ meetingId: meeting.id, file })
      await queryClient.invalidateQueries({ queryKey: ['meetings', meeting.id] })
      toast.success('Meeting audio uploaded')
    } catch (error: unknown) {
      toast.error(extractErrorMessage(error, 'Failed to upload meeting audio'))
    } finally {
      setUploading(false)
    }
  }

  if (!canManage) return null

  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      {!meeting.actualEndTime && (
        <button
          data-manage="meetings"
          type="button"
          onClick={() => runtimeMutation.mutate()}
          disabled={runtimeMutation.isPending}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-border bg-white px-3 text-sm font-semibold text-ink disabled:opacity-60"
        >
          {active ? <Square className="size-4" /> : <Play className="size-4" />}
          {runtimeMutation.isPending ? 'Updating...' : active ? 'End meeting' : 'Start meeting'}
        </button>
      )}
      {canRecord && (
        <button
          data-manage="meetings"
          type="button"
          onClick={() =>
            recorder.isRecording
              ? void stopAndUpload()
              : void recorder.startRecording().then((ok) => {
                  if (!ok) toast.error('Microphone access was denied or unavailable')
                })
          }
          disabled={uploading}
          aria-label={recorder.isRecording ? 'Stop audio recording' : 'Record meeting audio'}
          title={recorder.isRecording ? 'Stop and upload audio' : 'Record meeting audio'}
          className={`inline-flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm font-semibold disabled:opacity-60 ${recorder.isRecording ? 'bg-tag-red-text text-white' : 'bg-ink text-white'}`}
        >
          {recorder.isRecording ? <Square className="size-4" /> : <Mic className="size-4" />}
          {recorder.isRecording
            ? `Stop · ${formatRuntime(recorder.duration)}`
            : uploading
              ? 'Uploading...'
              : 'Record'}
        </button>
      )}
    </div>
  )
}

export function MeetingWorkspace({
  meeting,
  canManage,
  showRuntime = true,
}: {
  meeting: MeetingInfo
  canManage: boolean
  showRuntime?: boolean
}) {
  return (
    <div className="space-y-5">
      {showRuntime && <Runtime meeting={meeting} />}
      <section className="rounded-xl border border-border bg-white p-5 md:p-6">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
          <h2 className="text-sm font-semibold text-ink">Meeting workspace</h2>
          <p className="text-xs text-muted">Everything saves as you work.</p>
        </div>
        <div className="grid items-stretch gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <section
            aria-label="Agenda checklist"
            className="rounded-xl border border-border bg-warm/15 p-4 md:p-5"
          >
            <AgendaChecklist meeting={meeting} canManage={canManage} />
          </section>
          <section
            aria-label="Live notes"
            className="rounded-xl border border-border bg-warm/15 p-4 md:p-5"
          >
            <NotesEditor meeting={meeting} canManage={canManage} />
          </section>
        </div>
      </section>
    </div>
  )
}

export function MeetingWorkspaceRail({
  meeting,
  canManage,
}: {
  meeting: MeetingInfo
  canManage: boolean
}) {
  return (
    <aside className="rounded-xl border border-border bg-white p-5 lg:sticky lg:top-5">
      <div className="flex min-h-[36rem] flex-col gap-5">
        <AgendaChecklist meeting={meeting} canManage={canManage} />
        <div className="flex min-h-[22rem] flex-1 flex-col border-t border-border pt-5">
          <NotesEditor meeting={meeting} canManage={canManage} />
        </div>
      </div>
    </aside>
  )
}
