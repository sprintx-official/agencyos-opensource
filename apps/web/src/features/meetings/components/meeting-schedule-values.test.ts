import { describe, expect, it } from 'vitest'
import type { MeetingScheduleExceptionInfo, MeetingScheduleInfo } from '../types'
import {
  buildMeetingSchedulePayload,
  canJoinScheduledMeetingWindow,
  getInitialMeetingScheduleValues,
  getMeetingScheduleValidationError,
  getMonthDays,
  groupScheduleExceptionsByDate,
  shiftMonth,
} from './meeting-schedule-values'

const baseSchedule: MeetingScheduleInfo = {
  id: 'schedule-1',
  title: 'Daily opening huddle',
  meetingType: 'TEAM_MEETING',
  sessionLabel: 'Opening',
  agendaText: 'Share yesterday and today plans',
  timezone: 'Asia/Karachi',
  startDate: '2026-07-01',
  endDate: null,
  startTimeLocal: '11:00',
  durationMinutes: 30,
  workingDays: [1, 2, 3, 4, 5],
  teamId: null,
  conversationId: 'conversation-1',
  createdById: 'hr-1',
  isActive: true,
  participants: [
    { id: 'participant-1', userId: 'user-1' },
    { id: 'participant-2', userId: 'user-2' },
  ],
}

describe('meeting schedule month helpers', () => {
  it('builds stable local month days without timezone drift', () => {
    const days = getMonthDays('2026-02', '2026-02-10')

    expect(days).toHaveLength(28)
    expect(days[0]).toMatchObject({
      date: '2026-02-01',
      dayOfMonth: 1,
      weekday: 0,
      isWeekend: true,
      isToday: false,
    })
    expect(days[9]).toMatchObject({
      date: '2026-02-10',
      dayOfMonth: 10,
      weekday: 2,
      isWeekend: false,
      isToday: true,
    })
  })

  it('handles leap-year month lengths and month navigation', () => {
    expect(getMonthDays('2028-02')).toHaveLength(29)
    expect(shiftMonth('2026-01', -1)).toBe('2025-12')
    expect(shiftMonth('2026-12', 1)).toBe('2027-01')
  })
})

describe('meeting schedule exception helpers', () => {
  it('groups global and schedule-specific no-meeting days by date', () => {
    const exceptions: MeetingScheduleExceptionInfo[] = [
      {
        id: 'global-1',
        scheduleId: null,
        date: '2026-07-04',
        reason: 'Public holiday',
        createdById: 'owner-1',
        createdAt: '2026-06-01T00:00:00.000Z',
      },
      {
        id: 'schedule-exception-1',
        scheduleId: 'schedule-1',
        date: '2026-07-04',
        reason: 'Team offsite',
        createdById: 'hr-1',
        createdAt: '2026-06-02T00:00:00.000Z',
      },
      {
        id: 'schedule-exception-2',
        scheduleId: 'schedule-2',
        date: '2026-07-05',
        reason: 'Lead review moved',
        createdById: 'hr-1',
        createdAt: '2026-06-03T00:00:00.000Z',
      },
    ]

    expect(groupScheduleExceptionsByDate(exceptions)).toEqual({
      '2026-07-04': {
        global: [exceptions[0]],
        schedule: [exceptions[1]],
      },
      '2026-07-05': {
        global: [],
        schedule: [exceptions[2]],
      },
    })
  })
})

describe('meeting schedule form helpers', () => {
  it('initializes direct participant schedules from existing participants', () => {
    expect(getInitialMeetingScheduleValues(baseSchedule).participantUserIds).toEqual([
      'user-1',
      'user-2',
    ])
  })

  it('initializes team schedules with selected teams and saved members on edit', () => {
    expect(
      getInitialMeetingScheduleValues({
        ...baseSchedule,
        teamId: 'team-1',
        teamIds: ['team-1', 'team-2'],
      }),
    ).toEqual(
      expect.objectContaining({
        teamIds: ['team-1', 'team-2'],
        participantUserIds: ['user-1', 'user-2'],
      }),
    )
  })

  it('validates required schedule fields before submitting', () => {
    expect(
      getMeetingScheduleValidationError({
        ...getInitialMeetingScheduleValues(),
        title: '  ',
        participantUserIds: ['user-1'],
      }),
    ).toBe('Title is required')

    expect(
      getMeetingScheduleValidationError({
        ...getInitialMeetingScheduleValues(),
        title: 'Opening',
        endDate: '2026-06-30',
        participantUserIds: ['user-1'],
      }),
    ).toBe('End date must be on or after start date')

    expect(
      getMeetingScheduleValidationError({
        ...getInitialMeetingScheduleValues(),
        title: 'Opening',
        participantUserIds: [],
        teamIds: [],
      }),
    ).toBe('Select a team or at least one participant')
  })

  it('normalizes the API payload while preserving local date and time strings', () => {
    expect(
      buildMeetingSchedulePayload({
        ...getInitialMeetingScheduleValues(),
        title: '  Opening huddle  ',
        sessionLabel: '  Opening  ',
        agendaText: '  Daily plan  ',
        timezone: ' Asia/Karachi ',
        startDate: '2026-07-01',
        endDate: '',
        startTimeLocal: '11:00',
        durationMinutes: '30',
        workingDays: [5, 1, 1, 3],
        teamIds: ['team-2', 'team-1', 'team-2'],
        participantUserIds: ['user-2', 'user-1'],
        isActive: true,
      }),
    ).toEqual({
      title: 'Opening huddle',
      meetingType: 'TEAM_MEETING',
      sessionLabel: 'Opening',
      agendaText: 'Daily plan',
      timezone: 'Asia/Karachi',
      startDate: '2026-07-01',
      endDate: null,
      startTimeLocal: '11:00',
      durationMinutes: 30,
      workingDays: [1, 3, 5],
      teamId: 'team-2',
      teamIds: ['team-2', 'team-1'],
      participantUserIds: ['user-2', 'user-1'],
      isActive: true,
    })
  })

  it('keeps cleared optional fields in the payload so updates can detach old values', () => {
    expect(
      buildMeetingSchedulePayload({
        ...getInitialMeetingScheduleValues(),
        title: 'Opening huddle',
        sessionLabel: '   ',
        agendaText: '',
        endDate: '',
        teamIds: [],
        participantUserIds: ['user-1'],
      }),
    ).toEqual(
      expect.objectContaining({
        sessionLabel: null,
        agendaText: null,
        endDate: null,
        teamId: null,
        teamIds: [],
      }),
    )
  })
})

describe('scheduled meeting join window helpers', () => {
  it('allows joining from fifteen minutes before start until the meeting end', () => {
    const meeting = {
      startTime: '2026-07-01T06:00:00.000Z',
      endTime: '2026-07-01T06:30:00.000Z',
    }

    expect(canJoinScheduledMeetingWindow(meeting, new Date('2026-07-01T05:44:59.000Z'))).toBe(false)
    expect(canJoinScheduledMeetingWindow(meeting, new Date('2026-07-01T05:45:00.000Z'))).toBe(true)
    expect(canJoinScheduledMeetingWindow(meeting, new Date('2026-07-01T06:30:00.000Z'))).toBe(true)
    expect(canJoinScheduledMeetingWindow(meeting, new Date('2026-07-01T06:30:01.000Z'))).toBe(false)
  })
})
