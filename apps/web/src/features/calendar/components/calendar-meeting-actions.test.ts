import { describe, expect, it } from 'vitest'
import { canJoinCalendarMeetingHuddle } from './calendar-meeting-actions'

describe('canJoinCalendarMeetingHuddle', () => {
  it('allows scheduled meeting huddle joins during the join window', () => {
    expect(
      canJoinCalendarMeetingHuddle(
        {
          source: 'meeting',
          scheduleId: 'schedule-1',
          startTime: '2026-07-01T06:00:00.000Z',
          endTime: '2026-07-01T06:30:00.000Z',
        },
        new Date('2026-07-01T05:45:00.000Z'),
      ),
    ).toBe(true)
  })

  it('blocks ordinary meetings and scheduled meetings outside the join window', () => {
    expect(
      canJoinCalendarMeetingHuddle(
        {
          source: 'meeting',
          scheduleId: null,
          startTime: '2026-07-01T06:00:00.000Z',
          endTime: '2026-07-01T06:30:00.000Z',
        },
        new Date('2026-07-01T06:00:00.000Z'),
      ),
    ).toBe(false)

    expect(
      canJoinCalendarMeetingHuddle(
        {
          source: 'meeting',
          scheduleId: 'schedule-1',
          startTime: '2026-07-01T06:00:00.000Z',
          endTime: '2026-07-01T06:30:00.000Z',
        },
        new Date('2026-07-01T06:30:01.000Z'),
      ),
    ).toBe(false)
  })
})
