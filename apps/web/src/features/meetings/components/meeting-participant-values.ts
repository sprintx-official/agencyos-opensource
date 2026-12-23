import type { MeetingAttendee, UserOption } from '../types'

export type MeetingParticipantDraft =
  | { kind: 'user'; userId: string; name: string }
  | {
      kind: 'contact'
      accountContactId: string
      accountId: string
      name: string
    }
  | { kind: 'external'; externalName: string }

export interface MeetingAttendeeInput {
  userId?: string
  accountContactId?: string
  externalName?: string
}

export function meetingParticipantKey(participant: MeetingParticipantDraft): string {
  if (participant.kind === 'user') return `user:${participant.userId}`
  if (participant.kind === 'contact') return `contact:${participant.accountContactId}`
  return `external:${participant.externalName.toLocaleLowerCase()}`
}

export function dedupeMeetingParticipants(
  participants: MeetingParticipantDraft[],
): MeetingParticipantDraft[] {
  const seen = new Set<string>()
  return participants.filter((participant) => {
    const key = meetingParticipantKey(participant)
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

export function meetingAttendeesToDrafts(
  attendees: MeetingAttendee[],
  accountId: string,
): MeetingParticipantDraft[] {
  return dedupeMeetingParticipants(
    attendees.flatMap((attendee): MeetingParticipantDraft[] => {
      if (attendee.userId && attendee.user) {
        return [
          {
            kind: 'user',
            userId: attendee.userId,
            name: `${attendee.user.firstName} ${attendee.user.lastName}`.trim(),
          },
        ]
      }
      if (attendee.accountContactId && attendee.accountContact) {
        return [
          {
            kind: 'contact',
            accountContactId: attendee.accountContactId,
            accountId,
            name: attendee.accountContact.name,
          },
        ]
      }
      const externalName = attendee.externalName?.trim()
      return externalName ? [{ kind: 'external', externalName }] : []
    }),
  )
}

export function clearParticipantsForPreviousClient(
  participants: MeetingParticipantDraft[],
  accountId: string,
): MeetingParticipantDraft[] {
  return participants.filter(
    (participant) => participant.kind !== 'contact' || participant.accountId === accountId,
  )
}

export function toMeetingAttendeeInputs(
  participants: MeetingParticipantDraft[],
): MeetingAttendeeInput[] {
  return dedupeMeetingParticipants(participants).map((participant) => {
    if (participant.kind === 'user') return { userId: participant.userId }
    if (participant.kind === 'contact') {
      return { accountContactId: participant.accountContactId }
    }
    return { externalName: participant.externalName.trim() }
  })
}

export function replaceInternalMeetingParticipants(
  participants: MeetingParticipantDraft[],
  ids: string[],
  users: UserOption[],
): MeetingParticipantDraft[] {
  const next: MeetingParticipantDraft[] = participants.filter(
    (participant) => participant.kind !== 'user',
  )
  for (const id of ids) {
    const selected = participants.find(
      (participant) => participant.kind === 'user' && participant.userId === id,
    )
    if (selected) {
      next.push(selected)
      continue
    }
    const user = users.find((option) => option.id === id)
    if (user)
      next.push({ kind: 'user', userId: id, name: `${user.firstName} ${user.lastName}`.trim() })
  }
  return next
}
