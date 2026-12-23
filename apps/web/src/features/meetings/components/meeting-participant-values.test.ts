import { describe, expect, it } from 'vitest'
import {
  clearParticipantsForPreviousClient,
  meetingAttendeesToDrafts,
  toMeetingAttendeeInputs,
} from './meeting-participant-values'

describe('meeting participant values', () => {
  it('converts persisted attendees into editable drafts and API inputs', () => {
    const drafts = meetingAttendeesToDrafts(
      [
        {
          id: 'a1',
          userId: 'u1',
          user: { id: 'u1', firstName: 'A', lastName: 'User', role: 'BUILDER' },
        },
        {
          id: 'a2',
          accountContactId: 'c1',
          accountContact: { id: 'c1', name: 'Client Person' },
        },
        { id: 'a3', externalName: 'Guest' },
      ],
      'account-1',
    )

    expect(toMeetingAttendeeInputs(drafts)).toEqual([
      { userId: 'u1' },
      { accountContactId: 'c1' },
      { externalName: 'Guest' },
    ])
  })

  it('removes only contacts from a previous client', () => {
    expect(
      clearParticipantsForPreviousClient(
        [
          { kind: 'user', userId: 'u1', name: 'User' },
          {
            kind: 'contact',
            accountContactId: 'c1',
            accountId: 'account-1',
            name: 'Client',
          },
          { kind: 'external', externalName: 'Guest' },
        ],
        'account-2',
      ),
    ).toEqual([
      { kind: 'user', userId: 'u1', name: 'User' },
      { kind: 'external', externalName: 'Guest' },
    ])
  })
})
