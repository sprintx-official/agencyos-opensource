import { describe, expect, it } from 'vitest'
import {
  createMeetingScheduleExceptionSchema,
  createMeetingScheduleSchema,
  createMeetingSchema,
  meetingRecordingUploadAbortSchema,
  meetingRecordingUploadCompleteSchema,
  meetingRecordingUploadInitSchema,
  meetingRecordingUploadPartUrlSchema,
  meetingScheduleMonthQuerySchema,
  updateMeetingScheduleSchema,
  updateMeetingSchema,
} from './meeting'

const validCreateMeeting = {
  title: 'Client sync',
  startTime: '2026-06-15T08:00:00.000Z',
  endTime: '2026-06-15T08:30:00.000Z',
  platform: 'ZOOM',
  meetingType: 'CLIENT_CALL',
}

describe('meeting validation', () => {
  it('accepts AgencyOS as a meeting platform', () => {
    expect(
      createMeetingSchema.safeParse({ ...validCreateMeeting, platform: 'AGENCYOS' }).success,
    ).toBe(true)
  })

  it('rejects invalid meeting timestamp strings before service conversion', () => {
    expect(
      createMeetingSchema.safeParse({ ...validCreateMeeting, startTime: 'not-a-date' }).success,
    ).toBe(false)
    expect(updateMeetingSchema.safeParse({ endTime: 'not-a-date' }).success).toBe(false)
  })

  it('rejects meetings whose end time is not after start time', () => {
    expect(
      createMeetingSchema.safeParse({
        ...validCreateMeeting,
        endTime: '2026-06-15T08:00:00.000Z',
      }).success,
    ).toBe(false)
    expect(
      updateMeetingSchema.safeParse({
        startTime: '2026-06-15T08:30:00.000Z',
        endTime: '2026-06-15T08:00:00.000Z',
      }).success,
    ).toBe(false)
  })

  it('requires exactly one identity for each meeting attendee', () => {
    const userId = '11111111-1111-4111-8111-111111111111'
    const accountContactId = '22222222-2222-4222-8222-222222222222'

    expect(
      updateMeetingSchema.safeParse({
        attendees: [{ userId, accountContactId }],
      }).success,
    ).toBe(false)
    expect(
      createMeetingSchema.safeParse({
        ...validCreateMeeting,
        attendees: [{ externalName: '   ' }],
      }).success,
    ).toBe(false)
    expect(
      updateMeetingSchema.safeParse({
        attendees: [{ userId }, { accountContactId }, { externalName: ' Guest ' }],
      }).success,
    ).toBe(true)
  })
})

describe('meeting recording upload validation', () => {
  const uploadIdentity = {
    uploadId: 'upload-1',
    storageKey: 'recordings/meeting-1/recording.mp4',
  }

  it('accepts supported recordings up to 50 GB', () => {
    expect(
      meetingRecordingUploadInitSchema.safeParse({
        fileName: 'long-meeting.mp4',
        mimeType: 'video/mp4',
        fileSize: 50 * 1024 * 1024 * 1024,
      }).success,
    ).toBe(true)
  })

  it('rejects oversized and unsupported recordings', () => {
    expect(
      meetingRecordingUploadInitSchema.safeParse({
        fileName: 'too-large.mp4',
        mimeType: 'video/mp4',
        fileSize: 50 * 1024 * 1024 * 1024 + 1,
      }).success,
    ).toBe(false)
    expect(
      meetingRecordingUploadInitSchema.safeParse({
        fileName: 'notes.pdf',
        mimeType: 'application/pdf',
        fileSize: 1024,
      }).success,
    ).toBe(false)
  })

  it('requires unique ascending completion parts', () => {
    const valid = {
      ...uploadIdentity,
      fileName: 'long-meeting.mp4',
      mimeType: 'video/mp4',
      fileSize: 1024,
      parts: [
        { partNumber: 1, etag: '"etag-1"' },
        { partNumber: 2, etag: '"etag-2"' },
      ],
    }

    expect(meetingRecordingUploadCompleteSchema.safeParse(valid).success).toBe(true)
    expect(
      meetingRecordingUploadCompleteSchema.safeParse({
        ...valid,
        parts: [
          { partNumber: 2, etag: '"etag-2"' },
          { partNumber: 1, etag: '"etag-1"' },
        ],
      }).success,
    ).toBe(false)
    expect(
      meetingRecordingUploadCompleteSchema.safeParse({
        ...valid,
        parts: [
          { partNumber: 1, etag: '"etag-1"' },
          { partNumber: 1, etag: '"etag-duplicate"' },
        ],
      }).success,
    ).toBe(false)
  })

  it('validates part signing and abort upload identities', () => {
    expect(
      meetingRecordingUploadPartUrlSchema.safeParse({
        ...uploadIdentity,
        partNumber: 1,
      }).success,
    ).toBe(true)
    expect(meetingRecordingUploadAbortSchema.safeParse(uploadIdentity).success).toBe(true)
  })
})

const validSchedule = {
  title: 'Daily Opening Report',
  meetingType: 'TEAM_MEETING',
  sessionLabel: 'Opening',
  timezone: 'Asia/Karachi',
  startDate: '2026-07-01',
  startTimeLocal: '11:00',
  durationMinutes: 30,
  workingDays: [1, 2, 3, 4, 5],
  participantUserIds: ['11111111-1111-4111-8111-111111111111'],
}

describe('meeting schedule validation', () => {
  it('accepts flexible internal schedule meeting types', () => {
    expect(createMeetingScheduleSchema.parse(validSchedule).meetingType).toBe('TEAM_MEETING')
    expect(
      createMeetingScheduleSchema.parse({
        ...validSchedule,
        meetingType: 'TEAM_LEAD_MEETING',
      }).meetingType,
    ).toBe('TEAM_LEAD_MEETING')
    expect(
      createMeetingScheduleSchema.parse({
        ...validSchedule,
        meetingType: 'HR_MEETING',
      }).meetingType,
    ).toBe('HR_MEETING')
  })

  it('rejects invalid local dates, times, durations, and working days', () => {
    expect(
      createMeetingScheduleSchema.safeParse({ ...validSchedule, startDate: '07/01/2026' }).success,
    ).toBe(false)
    expect(
      createMeetingScheduleSchema.safeParse({ ...validSchedule, startDate: '2026-02-31' }).success,
    ).toBe(false)
    expect(
      createMeetingScheduleSchema.safeParse({ ...validSchedule, startTimeLocal: '25:00' }).success,
    ).toBe(false)
    expect(
      createMeetingScheduleSchema.safeParse({ ...validSchedule, durationMinutes: 0 }).success,
    ).toBe(false)
    expect(
      createMeetingScheduleSchema.safeParse({ ...validSchedule, workingDays: [1, 7] }).success,
    ).toBe(false)
  })

  it('accepts nullable optional schedule copy from the web form', () => {
    expect(
      createMeetingScheduleSchema.safeParse({
        ...validSchedule,
        sessionLabel: null,
        agendaText: null,
        endDate: null,
        teamId: null,
      }).success,
    ).toBe(true)
  })

  it('allows partial schedule updates without losing validation', () => {
    expect(updateMeetingScheduleSchema.safeParse({ sessionLabel: '' }).success).toBe(true)
    expect(
      updateMeetingScheduleSchema.safeParse({ sessionLabel: null, agendaText: null }).success,
    ).toBe(true)
    expect(updateMeetingScheduleSchema.safeParse({ teamId: '' }).success).toBe(true)
    expect(updateMeetingScheduleSchema.safeParse({ participantUserIds: [] }).success).toBe(true)
    expect(updateMeetingScheduleSchema.safeParse({ durationMinutes: -1 }).success).toBe(false)
  })

  it('validates schedule exceptions as local dates', () => {
    expect(
      createMeetingScheduleExceptionSchema.parse({
        date: '2026-07-04',
        reason: 'Company holiday',
      }).reason,
    ).toBe('Company holiday')
    expect(
      createMeetingScheduleExceptionSchema.safeParse({
        date: '2026-7-4',
        reason: 'Bad date',
      }).success,
    ).toBe(false)
    expect(
      createMeetingScheduleExceptionSchema.safeParse({
        date: '2026-13-04',
        reason: 'Bad date',
      }).success,
    ).toBe(false)
  })

  it('validates schedule month queries as real months', () => {
    expect(meetingScheduleMonthQuerySchema.parse({ month: '2026-07' }).month).toBe('2026-07')
    expect(meetingScheduleMonthQuerySchema.safeParse({ month: '2026-13' }).success).toBe(false)
    expect(meetingScheduleMonthQuerySchema.safeParse({ month: '2026-7' }).success).toBe(false)
  })
})
