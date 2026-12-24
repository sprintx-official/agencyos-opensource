import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { extractErrorMessage } from '@/shared/lib/api'
import { updateMeeting } from '../api'
import { useMeetingContacts, useMeetingUsers } from '../hooks/use-meeting-lookups'
import { UserAvatar } from '@/shared/components/user-avatar'
import type { MeetingInfo } from '../types'
import { attendeeName } from '../types'
import { MeetingParticipantPicker } from './meeting-participant-picker'
import {
  meetingAttendeesToDrafts,
  toMeetingAttendeeInputs,
  type MeetingParticipantDraft,
} from './meeting-participant-values'

interface CompletedMeetingAttendeesSectionProps {
  meeting: MeetingInfo
  canManage: boolean
  initialEditing?: boolean
  onSaved: () => void
}

export function CompletedMeetingAttendeesSection({
  meeting,
  canManage,
  initialEditing = false,
  onSaved,
}: CompletedMeetingAttendeesSectionProps) {
  const queryClient = useQueryClient()
  const attendees = meeting.attendees ?? []
  const [editing, setEditing] = useState(initialEditing)
  const [participants, setParticipants] = useState<MeetingParticipantDraft[]>(() =>
    meetingAttendeesToDrafts(attendees, meeting.accountId ?? ''),
  )
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    setParticipants(meetingAttendeesToDrafts(meeting.attendees ?? [], meeting.accountId ?? ''))
  }, [meeting])

  const { data: users = [] } = useMeetingUsers(editing)
  const { data: contacts = [] } = useMeetingContacts(meeting.accountId, editing)

  function cancel() {
    setParticipants(meetingAttendeesToDrafts(meeting.attendees ?? [], meeting.accountId ?? ''))
    setEditing(false)
  }

  async function save() {
    setSaving(true)
    try {
      await updateMeeting(meeting.id, { attendees: toMeetingAttendeeInputs(participants) })
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['meetings', meeting.id] }),
        queryClient.invalidateQueries({ queryKey: ['meetings'] }),
      ])
      toast.success('Attendees updated')
      setEditing(false)
      onSaved()
    } catch (error: unknown) {
      toast.error(extractErrorMessage(error, 'Failed to update attendees'))
    } finally {
      setSaving(false)
    }
  }

  if (editing && canManage) {
    return (
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted">Attendees</p>
          <div className="flex items-center gap-2">
            <button type="button" onClick={cancel} className="text-xs text-muted hover:text-ink">
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void save()}
              disabled={saving}
              className="rounded-lg bg-ink px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save changes'}
            </button>
          </div>
        </div>
        <MeetingParticipantPicker
          users={users.filter((user) => user.role !== 'CLIENT')}
          contacts={contacts}
          accountId={meeting.accountId ?? ''}
          participants={participants}
          onChange={setParticipants}
        />
      </section>
    )
  }

  return (
    <section className="group space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-[11px] font-medium uppercase tracking-wider text-muted">Attendees</p>
        {canManage && (
          <button
            data-manage="meetings"
            type="button"
            onClick={() => setEditing(true)}
            aria-label="Edit attendees"
            className="rounded-md border border-border px-2.5 py-1.5 text-xs text-muted opacity-0 transition-opacity hover:bg-warm hover:text-ink group-hover:opacity-100 focus:opacity-100 focus-visible:opacity-100"
          >
            Edit
          </button>
        )}
      </div>
      {attendees.length > 0 ? (
        <div className="flex flex-wrap items-center gap-3">
          {attendees.map((attendee) => (
            <div key={attendee.id} className="flex items-center gap-2">
              <UserAvatar
                name={attendeeName(attendee)}
                src={attendee.user?.avatarUrl}
                userId={attendee.user?.id}
                size="sm"
              />
              <span className="text-xs text-ink">{attendeeName(attendee)}</span>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-xs text-muted">No attendees</p>
      )}
    </section>
  )
}
