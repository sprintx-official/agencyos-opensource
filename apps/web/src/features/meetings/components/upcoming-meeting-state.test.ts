import { describe, expect, it } from 'vitest'
import type { MeetingInfo } from '../types'
import {
  createMeetingCalendarFile,
  getMeetingDetailViewState,
  getUpcomingJoinState,
  getUpcomingTimingLabel,
} from './upcoming-meeting-state'

function meeting(overrides: Partial<MeetingInfo> = {}): MeetingInfo {
  return {
    id: 'meeting-1',
    title: 'Client, planning; review',
    startTime: '2026-09-07T10:00:00.000Z',
    endTime: '2026-09-07T10:30:00.000Z',
    platform: 'GOOGLE_MEET',
    meetingType: 'CLIENT_CALL',
    meetingLink: null,
    createdById: 'user-1',
    createdAt: '2026-09-01T10:00:00.000Z',
    ...overrides,
  }
}

describe('upcoming meeting state', () => {
  it('selects the page experience from the meeting end time', () => {
    expect(getMeetingDetailViewState(meeting(), new Date('2026-09-07T09:00:00.000Z'))).toBe(
      'upcoming',
    )
    expect(getMeetingDetailViewState(meeting(), new Date('2026-09-07T10:15:00.000Z'))).toBe(
      'upcoming',
    )
    expect(getMeetingDetailViewState(meeting(), new Date('2026-09-07T10:30:01.000Z'))).toBe(
      'completed',
    )
  })

  it('keeps an overrun meeting in the active workspace until it is ended', () => {
    expect(
      getMeetingDetailViewState(
        meeting({ actualStartTime: '2026-09-07T10:00:00.000Z', actualEndTime: null }),
        new Date('2026-09-07T10:45:00.000Z'),
      ),
    ).toBe('upcoming')
  })

  it('shows a precise countdown within the next hour', () => {
    expect(getUpcomingTimingLabel(meeting(), new Date('2026-09-07T09:42:00.000Z'))).toBe(
      'Starts in 18 minutes',
    )
  })

  it('uses friendly labels for today and tomorrow', () => {
    expect(
      getUpcomingTimingLabel(
        meeting({ startTime: '2026-09-07T18:00:00.000Z' }),
        new Date('2026-09-07T08:00:00.000Z'),
      ),
    ).toBe('Today')
    expect(
      getUpcomingTimingLabel(
        meeting({ startTime: '2026-09-08T18:00:00.000Z' }),
        new Date('2026-09-07T08:00:00.000Z'),
      ),
    ).toBe('Tomorrow')
  })

  it('handles active and invalid meetings', () => {
    expect(getUpcomingTimingLabel(meeting(), new Date('2026-09-07T10:05:00.000Z'))).toBe(
      'In progress',
    )
    expect(getUpcomingTimingLabel(meeting({ startTime: 'invalid' }))).toBe('')
  })

  it('prefers an external meeting link', () => {
    expect(
      getUpcomingJoinState(
        meeting({ meetingLink: 'https://meet.example/client', scheduleId: 'schedule-1' }),
        new Date('2026-09-07T08:00:00.000Z'),
      ),
    ).toEqual({ kind: 'external', label: 'Join meeting' })
  })

  it('opens scheduled huddles during the join window', () => {
    expect(
      getUpcomingJoinState(
        meeting({ scheduleId: 'schedule-1' }),
        new Date('2026-09-07T09:45:00.000Z'),
      ),
    ).toEqual({ kind: 'huddle', label: 'Join huddle' })
  })

  it('explains when a scheduled huddle is too early', () => {
    expect(
      getUpcomingJoinState(
        meeting({ scheduleId: 'schedule-1' }),
        new Date('2026-09-07T09:44:00.000Z'),
      ),
    ).toEqual({
      kind: 'early',
      label: 'Join huddle',
      helper: 'Available 15 minutes before the meeting',
    })
  })

  it('reports a missing join destination', () => {
    expect(getUpcomingJoinState(meeting())).toEqual({
      kind: 'unavailable',
      label: 'Join unavailable',
      helper: 'No meeting link has been added',
    })
  })

  it('creates an escaped UTC iCalendar file', () => {
    const result = createMeetingCalendarFile(
      meeting({ meetingLink: 'https://meet.example/client' }),
    )

    expect(result.filename).toBe('client-planning-review.ics')
    expect(result.content).toContain('BEGIN:VCALENDAR\r\n')
    expect(result.content).toContain('UID:meeting-1@agencyos')
    expect(result.content).toContain('DTSTART:20260907T100000Z')
    expect(result.content).toContain('DTEND:20260907T103000Z')
    expect(result.content).toContain('SUMMARY:Client\\, planning\\; review')
    expect(result.content).toContain('URL:https://meet.example/client')
    expect(result.content).toContain('END:VCALENDAR\r\n')
  })
})
