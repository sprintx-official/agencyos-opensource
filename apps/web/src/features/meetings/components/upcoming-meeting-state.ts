import type { MeetingInfo } from '../types'
import { canJoinScheduledMeetingWindow } from './meeting-schedule-values'
import { DEFAULT_POLICY } from '@agencyos/validation'

export type UpcomingMeetingJoinState = {
  kind: 'external' | 'huddle' | 'early' | 'unavailable'
  label: string
  helper?: string
}

export function getMeetingDetailViewState(
  meeting: Pick<MeetingInfo, 'endTime' | 'actualStartTime' | 'actualEndTime'>,
  now = new Date(),
): 'upcoming' | 'completed' {
  if (meeting.actualStartTime && !meeting.actualEndTime) return 'upcoming'
  const end = new Date(meeting.endTime)
  return Number.isFinite(end.getTime()) && end > now ? 'upcoming' : 'completed'
}

function localDayValue(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
}

export function getUpcomingTimingLabel(
  meeting: Pick<MeetingInfo, 'startTime' | 'endTime'>,
  now = new Date(),
): string {
  const start = new Date(meeting.startTime)
  const end = new Date(meeting.endTime)
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime())) return ''

  if (now >= start && now <= end) return 'In progress'

  const minutesUntilStart = Math.ceil((start.getTime() - now.getTime()) / 60_000)
  if (minutesUntilStart > 0 && minutesUntilStart < 60) {
    return `Starts in ${minutesUntilStart} ${minutesUntilStart === 1 ? 'minute' : 'minutes'}`
  }

  const dayDifference = Math.round((localDayValue(start) - localDayValue(now)) / 86_400_000)
  if (dayDifference === 0) return 'Today'
  if (dayDifference === 1) return 'Tomorrow'

  return start.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
}

export function getUpcomingJoinState(
  meeting: Pick<MeetingInfo, 'startTime' | 'endTime' | 'meetingLink' | 'scheduleId'>,
  now = new Date(),
  earlyJoinMinutes = DEFAULT_POLICY.meetingEarlyJoinMinutes,
): UpcomingMeetingJoinState {
  if (meeting.meetingLink) return { kind: 'external', label: 'Join meeting' }

  if (meeting.scheduleId) {
    if (canJoinScheduledMeetingWindow(meeting, now, earlyJoinMinutes)) {
      return { kind: 'huddle', label: 'Join huddle' }
    }
    return {
      kind: 'early',
      label: 'Join huddle',
      helper: `Available ${earlyJoinMinutes} minutes before the meeting`,
    }
  }

  return {
    kind: 'unavailable',
    label: 'Join unavailable',
    helper: 'No meeting link has been added',
  }
}

function calendarDate(value: string): string {
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return ''
  return date
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}Z$/, 'Z')
}

function escapeCalendarText(value: string): string {
  return value
    .replaceAll('\\', '\\\\')
    .replaceAll('\n', '\\n')
    .replaceAll(',', '\\,')
    .replaceAll(';', '\\;')
}

function calendarFilename(title: string): string {
  const slug = title
    .toLocaleLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  return `${slug || 'meeting'}.ics`
}

export function createMeetingCalendarFile(
  meeting: Pick<MeetingInfo, 'id' | 'title' | 'startTime' | 'endTime' | 'meetingLink'>,
): { filename: string; content: string } {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//AgencyOS//Meetings//EN',
    'BEGIN:VEVENT',
    `UID:${escapeCalendarText(meeting.id)}@agencyos`,
    `DTSTART:${calendarDate(meeting.startTime)}`,
    `DTEND:${calendarDate(meeting.endTime)}`,
    `SUMMARY:${escapeCalendarText(meeting.title)}`,
  ]
  if (meeting.meetingLink) lines.push(`URL:${meeting.meetingLink}`)
  lines.push('END:VEVENT', 'END:VCALENDAR', '')

  return { filename: calendarFilename(meeting.title), content: lines.join('\r\n') }
}
