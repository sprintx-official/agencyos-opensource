import { UserAvatar } from '@/shared/components/user-avatar'
import { attendeeName, type MeetingAttendee } from '../types'

export function UpcomingMeetingAttendees({ attendees }: { attendees: MeetingAttendee[] }) {
  return (
    <section className="rounded-xl border border-border bg-white p-5">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-ink">Attendees</h2>
        <span className="text-xs text-muted">{attendees.length}</span>
      </div>

      {attendees.length ? (
        <div className="space-y-3">
          {attendees.map((attendee) => {
            const name = attendeeName(attendee)
            const role = attendee.user?.role || (attendee.accountContact ? 'Client' : 'Guest')
            return (
              <div key={attendee.id} className="flex items-center gap-3">
                <UserAvatar
                  name={name}
                  src={attendee.user?.avatarUrl}
                  userId={attendee.user?.id}
                  size="md"
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink">{name}</p>
                  <p className="text-xs text-muted">{role}</p>
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        <p className="text-sm text-muted">No attendees have been added.</p>
      )}
    </section>
  )
}
