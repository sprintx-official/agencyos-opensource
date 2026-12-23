import {
  attendeeName,
  formatDuration,
  formatTime,
  isUpcoming,
  meetingTypeLabels,
  platformLabels,
  type MeetingInfo,
} from '../types'
import { UserAvatar } from '@/shared/components/user-avatar'

interface Props {
  meeting: MeetingInfo
  isSelected: boolean
  onSelect: () => void
}

export function MeetingListCard({ meeting: m, isSelected, onSelect }: Props) {
  const upcoming = isUpcoming(m)
  const attendees = m.attendees || []
  const visibleAttendees = attendees.slice(0, 3)
  const remainingAttendees = Math.max(attendees.length - visibleAttendees.length, 0)

  return (
    <button
      onClick={onSelect}
      className={`w-full text-left transition-colors ${isSelected ? 'bg-warm' : 'hover:bg-warm/40'}`}
    >
      <div className="grid min-w-0 grid-cols-[6.5rem_minmax(0,1fr)] items-center gap-3 px-3 py-3 sm:grid-cols-[7.5rem_minmax(0,1fr)_auto] sm:px-4">
        <div className="min-w-0 text-left">
          <p className="text-sm font-medium leading-tight text-ink">{formatTime(m.startTime)}</p>
          <p className="mt-0.5 text-xs text-muted">{formatDuration(m.startTime, m.endTime)}</p>
        </div>

        <div className="min-w-0">
          <div className="flex min-w-0 items-center gap-2">
            <p className="truncate text-sm font-semibold leading-tight text-ink">{m.title}</p>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted">
            <span className="rounded-full bg-tag-amber px-2 py-0.5 font-medium text-tag-amber-text">
              {meetingTypeLabels[m.meetingType] || m.meetingType}
            </span>
            <span>{platformLabels[m.platform] || m.platform}</span>
            {m.account && <span className="truncate">· {m.account.name}</span>}
            {m.project && <span className="truncate">· {m.project.name}</span>}
          </div>
        </div>

        <div className="col-span-2 flex min-w-0 items-center justify-between gap-3 sm:col-span-1 sm:justify-end">
          {visibleAttendees.length > 0 ? (
            <div className="flex items-center pl-1" aria-label={`${attendees.length} attendees`}>
              {visibleAttendees.map((attendee, index) => {
                const name = attendeeName(attendee)
                return (
                  <UserAvatar
                    key={attendee.id}
                    name={name}
                    src={attendee.user?.avatarUrl}
                    userId={attendee.user?.id}
                    size="sm"
                    title={name}
                    className={`rounded-full border-2 border-white ${index > 0 ? '-ml-2' : ''}`}
                  />
                )
              })}
              {remainingAttendees > 0 && (
                <span className="ml-1 text-xs text-muted">+{remainingAttendees}</span>
              )}
            </div>
          ) : (
            <span className="text-xs text-muted">No attendees</span>
          )}

          <div className="flex shrink-0 items-center gap-2">
            {(m.transcript || m.recordingStorageKey) && (
              <span className="hidden text-xs text-muted md:inline">
                {m.transcript ? 'Transcript' : 'Recording'}
              </span>
            )}
            <span
              className={`rounded-full px-2.5 py-1 text-xs font-medium ${upcoming ? 'bg-tag-blue text-tag-blue-text' : 'bg-tag-green text-tag-green-text'}`}
            >
              {upcoming ? 'Upcoming' : 'Completed'}
            </span>
          </div>
        </div>
      </div>
    </button>
  )
}
