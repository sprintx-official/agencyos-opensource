import { describe, expect, it } from 'vitest'
import {
  getMeetingFormTimeValidationError,
  toMeetingFormPayload,
  toMeetingFormPayloadTimes,
} from './meeting-form-values'

describe('meeting form time helpers', () => {
  it('blocks malformed datetimes before submit conversion', () => {
    expect(
      getMeetingFormTimeValidationError({
        startTime: 'not-a-date',
        endTime: '2026-06-16T10:00',
      }),
    ).toBe('Start time is invalid')
    expect(
      getMeetingFormTimeValidationError({
        startTime: '2026-06-16T09:00',
        endTime: 'not-a-date',
      }),
    ).toBe('End time is invalid')
  })

  it('keeps payload datetime conversion safe for valid form values', () => {
    expect(
      toMeetingFormPayloadTimes({
        startTime: '2026-06-16T09:00',
        endTime: '2026-06-16T10:30',
      }),
    ).toEqual({
      startTime: new Date('2026-06-16T09:00').toISOString(),
      endTime: new Date('2026-06-16T10:30').toISOString(),
    })
  })

  it('normalizes optional text fields before building the API payload', () => {
    expect(
      toMeetingFormPayload({
        title: '  Client sync  ',
        startTime: '2026-06-16T09:00',
        endTime: '2026-06-16T10:30',
        platform: 'ZOOM',
        meetingType: 'CLIENT_CALL',
        meetingLink: '   ',
        accountId: ' account-1 ',
        projectId: '   ',
        attendees: [{ externalName: 'Guest' }],
      }),
    ).toEqual({
      title: 'Client sync',
      startTime: new Date('2026-06-16T09:00').toISOString(),
      endTime: new Date('2026-06-16T10:30').toISOString(),
      platform: 'ZOOM',
      meetingType: 'CLIENT_CALL',
      accountId: 'account-1',
      projectId: '',
      meetingLink: '',
      attendees: [{ externalName: 'Guest' }],
    })
  })
})
