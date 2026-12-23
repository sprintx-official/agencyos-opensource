import { Link } from 'react-router'
import {
  attendeeName,
  formatDate,
  formatDuration,
  platformLabels,
  type MeetingInfo,
} from '../types'
import { getMeetingDetailPath, type MeetingVideoSourceTab } from './meeting-video-navigation'

interface MeetingVideoCardProps {
  meeting: MeetingInfo
  sourceTab?: MeetingVideoSourceTab
}

const POSTER_GRADIENTS = [
  'from-indigo-500/90 to-violet-700/90',
  'from-sky-500/90 to-blue-700/90',
  'from-emerald-500/90 to-teal-700/90',
  'from-amber-500/90 to-orange-700/90',
  'from-rose-500/90 to-pink-700/90',
  'from-slate-600/90 to-slate-800/90',
]

function gradientFor(id: string) {
  let sum = 0
  for (let i = 0; i < id.length; i++) sum += id.charCodeAt(i)
  return POSTER_GRADIENTS[sum % POSTER_GRADIENTS.length]
}

function attendeeLabel(meeting: MeetingInfo) {
  const names = (meeting.attendees || [])
    .map((a) => attendeeName(a, { fallback: '', short: true }))
    .filter(Boolean)
  if (names.length === 0) return null
  const shown = names.slice(0, 2).join(', ')
  return names.length > 2 ? `${shown} +${names.length - 2}` : shown
}

export function MeetingVideoCard({ meeting, sourceTab }: MeetingVideoCardProps) {
  const duration = formatDuration(meeting.startTime, meeting.endTime)
  const withWho = attendeeLabel(meeting)

  return (
    <Link to={getMeetingDetailPath(meeting.id, sourceTab)} className="group block">
      <div
        className={`relative aspect-video rounded-xl overflow-hidden bg-gradient-to-br ${gradientFor(
          meeting.id,
        )} transition-opacity group-hover:opacity-95`}
      >
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="flex items-center justify-center w-12 h-12 rounded-full bg-white/15 backdrop-blur-sm ring-1 ring-white/30 transition-transform group-hover:scale-110">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="white"
              className="translate-x-0.5"
            >
              <polygon points="6 4 20 12 6 20 6 4" />
            </svg>
          </span>
        </div>

        <span className="absolute bottom-2 left-2 text-[10px] font-medium px-2 py-0.5 rounded-md bg-black/45 text-white/90 backdrop-blur-sm">
          {platformLabels[meeting.platform] || meeting.platform}
        </span>

        {duration && (
          <span className="absolute bottom-2 right-2 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-black/65 text-white tabular-nums">
            {duration}
          </span>
        )}

        {meeting.transcript && (
          <span className="absolute top-2 right-2 flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full bg-white/85 text-ink">
            <span className="w-1.5 h-1.5 rounded-full bg-tag-purple-text" />
            Transcript
          </span>
        )}
      </div>

      <div className="mt-2.5">
        <p className="text-sm font-medium text-ink leading-snug line-clamp-2 group-hover:text-accent transition-colors">
          {meeting.title}
        </p>
        <div className="mt-1 text-xs text-muted flex items-center gap-1.5 flex-wrap">
          <span>{formatDate(meeting.startTime)}</span>
          {meeting.account && (
            <>
              <span className="text-border">&middot;</span>
              <span className="truncate max-w-[10rem]">{meeting.account.name}</span>
            </>
          )}
          {withWho && (
            <>
              <span className="text-border">&middot;</span>
              <span className="truncate max-w-[12rem]">with {withWho}</span>
            </>
          )}
        </div>
      </div>
    </Link>
  )
}
