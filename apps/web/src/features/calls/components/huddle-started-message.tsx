import { AlertCircle, Phone } from 'lucide-react'
import { relativeTimestamp } from '@/shared/lib/utils'
import { UserAvatar } from '@/shared/components/user-avatar'
import type { ChatMessage } from '@/shared/lib/chat-store'
import { useHuddleStore } from '../store/huddle-store'
import { useHuddleLobby } from '../hooks/use-huddle'
import {
  getLiveHuddleIdForMessage,
  normalizeHuddleStartedMetadata,
  type HuddleParticipantMeta,
} from '../lib/huddle-message-state'
import { RecordingCard } from './recording-card'

interface Props {
  message: ChatMessage
  onReply?: (messageId: string) => void
}

function formatTimeOfDay(iso: string): string | null {
  const date = new Date(iso)
  return isNaN(date.getTime())
    ? null
    : date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}

function ParticipantStack({ participants }: { participants: HuddleParticipantMeta[] }) {
  const max = 3
  const shown = participants.slice(0, max)
  const overflow = participants.length - shown.length
  return (
    <div className="flex items-center">
      {shown.map((p) => (
        <UserAvatar
          key={p.id}
          name={p.name}
          src={p.avatarUrl}
          userId={p.id}
          size="sm"
          title={p.name}
          className="-ml-1.5 ring-2 ring-surface first:ml-0"
        />
      ))}
      {overflow > 0 && (
        <span className="-ml-1.5 flex size-6 items-center justify-center rounded-lg bg-surface text-[9px] font-semibold text-muted ring-2 ring-surface">
          +{overflow}
        </span>
      )}
    </div>
  )
}

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}

export function HuddleStartedMessage({ message, onReply }: Props) {
  const meta = normalizeHuddleStartedMetadata(message.metadata)
  const liveByConversation = useHuddleStore((s) => s.liveByConversation)
  const active = useHuddleStore((s) => s.active)
  const recording = useHuddleStore((s) => s.recording)
  const readyMeetingByConversation = useHuddleStore((s) => s.readyMeetingByConversation)
  const openLobby = useHuddleLobby()

  if (!meta) return null

  const { huddleId, conversationId, endedAt, durationSeconds, participantCount } = meta
  const live = liveByConversation[conversationId]
  const liveHuddleId = getLiveHuddleIdForMessage({
    huddleId,
    endedAt,
    socketLiveHuddleId: live?.huddleId,
  })
  const isLive = liveHuddleId !== null

  const threadCount = message.threadReplyCount ?? 0
  const threadUnread = message.threadUnreadCount ?? 0

  const isActiveHuddle = active?.huddleId === huddleId
  const liveRecording = isActiveHuddle ? recording : null

  const persistedLiveRecording = meta.recording?.status === 'PROCESSING_LIVE'
  const persistedProcessing = meta.recording?.status === 'PROCESSING'
  const persistedReady = meta.recording?.status === 'READY'
  const recordingReady = persistedReady || liveRecording?.status === 'ready'
  const recordingProcessing =
    persistedProcessing ||
    (!isLive && persistedLiveRecording) ||
    liveRecording?.status === 'processing'
  const recordingFailed = meta.recording?.status === 'FAILED' || liveRecording?.status === 'failed'

  const meetingIdFromMeta =
    meta.meetingCard?.meetingId ?? meta.recording?.meetingId ?? meta.meetingId
  const meetingIdFromStore = readyMeetingByConversation[conversationId]
  const recordingDuration = meta.meetingCard?.durationSeconds ?? durationSeconds
  const activeMeetingId = meetingIdFromMeta ?? liveRecording?.meetingId ?? meetingIdFromStore

  const isThisHuddleRecording =
    isActiveHuddle &&
    recording.meetingId != null &&
    (recording.status === 'recording' || recording.status === 'processing')
  const liveRecordingDisplayStatus =
    liveRecording?.status === 'recording' || (!liveRecording && persistedLiveRecording)
      ? 'recording'
      : liveRecording?.status === 'processing' || (!liveRecording && persistedProcessing)
        ? 'processing'
        : null

  function ThreadReplies() {
    if (threadCount <= 0 || !onReply) return null
    return (
      <button
        type="button"
        onClick={() => onReply(message.id)}
        className={`mt-0.5 inline-flex items-center gap-1.5 text-[11px] hover:underline ${
          threadUnread > 0 ? 'font-semibold text-blue-600' : 'text-blue-600'
        }`}
      >
        {threadUnread > 0 && <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />}
        {threadUnread > 0 ? (
          <span>
            {threadUnread} new {threadUnread === 1 ? 'reply' : 'replies'}
          </span>
        ) : (
          <span>
            {threadCount} {threadCount === 1 ? 'reply' : 'replies'}
          </span>
        )}
        {message.lastThreadReplyAt && (
          <span className="text-muted/70">
            · last {relativeTimestamp(message.lastThreadReplyAt)}
          </span>
        )}
      </button>
    )
  }

  if (isLive) {
    return (
      <div className="px-5">
        <div className="my-2 flex items-center gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3">
          <span className="relative flex size-2.5 shrink-0">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-red-400 opacity-75" />
            <span className="relative inline-flex size-2.5 rounded-full bg-red-500" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-rose-700">Huddle in progress</p>
            {live?.count > 0 && (
              <p className="text-xs text-rose-600/70">
                {live.count} {live.count === 1 ? 'person' : 'people'} in the call
              </p>
            )}
            {(isThisHuddleRecording || liveRecordingDisplayStatus) && (
              <p className="mt-0.5 flex items-center gap-1 text-xs text-red-400">
                <span className="relative flex size-1.5 shrink-0">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-red-400 opacity-75" />
                  <span className="relative inline-flex size-1.5 rounded-full bg-red-500" />
                </span>
                {liveRecordingDisplayStatus === 'recording' ? 'Recording…' : 'Processing…'}
              </p>
            )}
            {liveRecording?.status === 'failed' && (
              <p className="mt-0.5 flex items-center gap-1 text-xs text-red-400">
                <AlertCircle className="h-3 w-3" />
                Recording failed
              </p>
            )}
          </div>
          <button
            onClick={() => openLobby(conversationId, liveHuddleId ?? huddleId)}
            className="shrink-0 rounded-lg bg-red-500 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-red-400 active:bg-red-600"
          >
            Join
          </button>
        </div>
        <ThreadReplies />
      </div>
    )
  }

  if (recordingReady && activeMeetingId) {
    return (
      <div className="px-5">
        <RecordingCard huddleId={huddleId} durationSeconds={recordingDuration} />
        <ThreadReplies />
      </div>
    )
  }

  if (recordingProcessing) {
    return (
      <div className="px-5">
        <div className="my-1 flex w-fit items-center gap-2 rounded-full border border-border bg-surface/40 px-3 py-1 text-xs text-muted">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-400" />
          Processing recording…
        </div>
        <ThreadReplies />
      </div>
    )
  }

  if (recordingFailed) {
    return (
      <div className="px-5">
        <div className="my-1 flex w-fit items-center gap-2 rounded-full border border-red-200 bg-red-50 px-3 py-1 text-xs text-red-700">
          <AlertCircle className="h-3.5 w-3.5" />
          Recording failed
        </div>
        <ThreadReplies />
      </div>
    )
  }

  const duration = typeof durationSeconds === 'number' ? formatDuration(durationSeconds) : null
  const count = typeof participantCount === 'number' ? participantCount : null
  const starterName = message.sender
    ? `${message.sender.firstName} ${message.sender.lastName}`.trim() || 'Someone'
    : 'Someone'
  const participants = Array.isArray(meta.participants) ? meta.participants : []
  const startedAt = typeof meta.startedAt === 'string' ? meta.startedAt : null
  const startedTime = startedAt ? formatTimeOfDay(startedAt) : null

  const metaParts = [
    duration,
    count !== null ? `${count} ${count === 1 ? 'person' : 'people'}` : null,
    startedTime ? `Started ${startedTime}` : null,
  ].filter(Boolean)

  return (
    <div className="px-5">
      <div className="my-2 flex items-center gap-3 rounded-xl border border-border bg-surface/40 px-4 py-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-surface text-muted">
          <Phone className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-foreground">
            <span className="font-semibold">{starterName}</span> started a huddle
          </p>
          {metaParts.length > 0 && (
            <p className="text-xs text-muted">Ended · {metaParts.join(' · ')}</p>
          )}
        </div>
        {participants.length > 0 && <ParticipantStack participants={participants} />}
      </div>
      <ThreadReplies />
    </div>
  )
}
