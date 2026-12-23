import { MEETING_PLATFORMS, MEETING_TYPES } from '@agencyos/types'
import { z } from 'zod'
import { LARGE_UPLOAD_MAX_BYTES, MULTIPART_UPLOAD_PART_SIZE_BYTES } from './large-upload'

const meetingPlatformEnum = z.enum(MEETING_PLATFORMS)
const meetingTypeEnum = z.enum(MEETING_TYPES)
function isRealLocalDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return false
  const [, year, month, day] = match
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)))
  return date.toISOString().slice(0, 10) === value
}

function isRealLocalMonth(value: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value)
}

function isValidTimezone(value: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value })
    return true
  } catch {
    return false
  }
}

const localDate = z.string().refine(isRealLocalDate, 'Use YYYY-MM-DD')
const localTime = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:mm')
const workingDay = z.number().int().min(0).max(6)
const scheduleTeamIdArray = z.array(z.string().uuid('Invalid team'))
const scheduleParticipantIdArray = z.array(z.string().uuid('Invalid participant'))
const scheduleParticipantIds = scheduleParticipantIdArray.default([])

const meetingDateTime = (requiredMessage: string) =>
  z.string().min(1, requiredMessage).datetime({ offset: true, message: 'Invalid meeting time' })

function meetingTimeRangeIsValid(value: { startTime?: string; endTime?: string }): boolean {
  if (!value.startTime || !value.endTime) return true
  return new Date(value.endTime).getTime() > new Date(value.startTime).getTime()
}

const meetingAttendeeInputSchema = z
  .object({
    userId: z.string().uuid().optional(),
    accountContactId: z.string().uuid().optional(),
    externalName: z.string().trim().min(1).optional(),
  })
  .refine(
    (value) =>
      [value.userId, value.accountContactId, value.externalName].filter(Boolean).length === 1,
    'Choose exactly one participant identity',
  )

export const createMeetingSchema = z
  .object({
    title: z.string().min(1, 'Title is required'),
    startTime: meetingDateTime('Start time is required'),
    endTime: meetingDateTime('End time is required'),
    platform: meetingPlatformEnum,
    meetingType: meetingTypeEnum,
    meetingLink: z.string().optional().or(z.literal('')),
    recordingLink: z.string().optional().or(z.literal('')),
    agendaText: z.string().optional().or(z.literal('')),
    notes: z.string().optional().or(z.literal('')),
    transcript: z.string().optional().or(z.literal('')),
    keyOutcomes: z.string().optional().or(z.literal('')),
    projectId: z.string().uuid().optional().or(z.literal('')),
    accountId: z.string().uuid().optional().or(z.literal('')),
    attendees: z.array(meetingAttendeeInputSchema).optional(),
  })
  .refine(meetingTimeRangeIsValid, {
    path: ['endTime'],
    message: 'End time must be after start time',
  })

export const updateMeetingSchema = z
  .object({
    title: z.string().min(1).optional(),
    startTime: meetingDateTime('Start time is required').optional(),
    endTime: meetingDateTime('End time is required').optional(),
    platform: meetingPlatformEnum.optional(),
    meetingType: meetingTypeEnum.optional(),
    meetingLink: z.string().optional().nullable(),
    recordingLink: z.string().optional().nullable(),
    agendaText: z.string().optional().nullable(),
    notes: z.string().optional().nullable(),
    transcript: z.string().optional().nullable(),
    keyOutcomes: z.string().optional().nullable(),
    projectId: z.string().uuid().optional().nullable().or(z.literal('')),
    accountId: z.string().uuid().optional().nullable().or(z.literal('')),
    attendees: z.array(meetingAttendeeInputSchema).optional(),
  })
  .refine(meetingTimeRangeIsValid, {
    path: ['endTime'],
    message: 'End time must be after start time',
  })

export const updateTranscriptSchema = z.object({
  transcript: z.string(),
  keyOutcomes: z.string().optional(),
})

export const updateMeetingWorkspaceSchema = z.object({
  agendaText: z.string().max(10000).optional().nullable(),
  notes: z.string().max(50000).optional().nullable(),
  keyOutcomes: z.string().max(10000).optional().nullable(),
})

export const MEETING_RECORDING_MAX_BYTES = LARGE_UPLOAD_MAX_BYTES
export const MEETING_RECORDING_PART_SIZE_BYTES = MULTIPART_UPLOAD_PART_SIZE_BYTES

const meetingRecordingMimeType = z.enum([
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/x-msvideo',
  'video/x-matroska',
  'audio/webm',
  'audio/mp4',
])

const meetingRecordingUploadIdentitySchema = z.object({
  uploadId: z.string().trim().min(1).max(1024),
  storageKey: z.string().trim().min(1).max(1024),
})

export const meetingRecordingUploadInitSchema = z.object({
  fileName: z.string().trim().min(1).max(255),
  mimeType: meetingRecordingMimeType,
  fileSize: z.number().int().positive().max(MEETING_RECORDING_MAX_BYTES),
})

export const meetingRecordingUploadPartUrlSchema = meetingRecordingUploadIdentitySchema.extend({
  partNumber: z.number().int().min(1).max(10_000),
})

export const meetingRecordingUploadCompleteSchema = meetingRecordingUploadIdentitySchema
  .extend({
    fileName: z.string().trim().min(1).max(255),
    mimeType: meetingRecordingMimeType,
    fileSize: z.number().int().positive().max(MEETING_RECORDING_MAX_BYTES),
    parts: z
      .array(
        z.object({
          partNumber: z.number().int().min(1).max(10_000),
          etag: z.string().trim().min(1).max(512),
        }),
      )
      .min(1)
      .max(Math.ceil(MEETING_RECORDING_MAX_BYTES / MEETING_RECORDING_PART_SIZE_BYTES)),
  })
  .superRefine((value, ctx) => {
    for (let index = 0; index < value.parts.length; index += 1) {
      if (index === 0 || value.parts[index].partNumber > value.parts[index - 1].partNumber) continue
      ctx.addIssue({
        code: 'custom',
        path: ['parts', index, 'partNumber'],
        message: 'Part numbers must be unique and ascending',
      })
    }
  })

export const meetingRecordingUploadAbortSchema = meetingRecordingUploadIdentitySchema

export const addMeetingAttendeeSchema = z.object({
  userId: z.string().uuid().optional(),
  accountContactId: z.string().uuid().optional(),
  externalName: z.string().optional(),
})

export const createActionItemSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  assignedToId: z.string().uuid('Assignee is required'),
})

export const updateActionItemSchema = z.object({
  title: z.string().min(1).optional(),
  assignedToId: z.string().uuid().optional(),
  isCompleted: z.boolean().optional(),
})

const meetingScheduleBaseSchema = z.object({
  title: z.string().trim().min(1, 'Title is required'),
  meetingType: meetingTypeEnum,
  sessionLabel: z.string().trim().max(80).nullish(),
  agendaText: z.string().trim().max(2000).nullish(),
  timezone: z
    .string()
    .trim()
    .min(1, 'Timezone is required')
    .refine(isValidTimezone, 'Invalid timezone'),
  startDate: localDate,
  endDate: localDate.optional().nullable().or(z.literal('')),
  startTimeLocal: localTime,
  durationMinutes: z.number().int().min(5).max(480),
  workingDays: z.array(workingDay).min(1, 'Select at least one working day'),
  teamId: z.string().uuid('Invalid team').optional().nullable().or(z.literal('')),
  teamIds: scheduleTeamIdArray.optional().default([]),
  participantUserIds: scheduleParticipantIds,
  isActive: z.boolean().optional(),
})

export const createMeetingScheduleSchema = meetingScheduleBaseSchema
  .refine((value) => !value.endDate || value.endDate >= value.startDate, {
    path: ['endDate'],
    message: 'End date must be on or after start date',
  })
  .refine(
    (value) =>
      Boolean(value.teamId) || value.teamIds.length > 0 || value.participantUserIds.length > 0,
    {
      path: ['participantUserIds'],
      message: 'Select a team or at least one participant',
    },
  )

export const updateMeetingScheduleSchema = meetingScheduleBaseSchema
  .extend({
    teamIds: scheduleTeamIdArray,
    participantUserIds: scheduleParticipantIdArray,
  })
  .partial()
  .refine((value) => !value.startDate || !value.endDate || value.endDate >= value.startDate, {
    path: ['endDate'],
    message: 'End date must be on or after start date',
  })

export const createMeetingScheduleExceptionSchema = z.object({
  date: localDate,
  reason: z.string().trim().min(1, 'Reason is required').max(160),
})

export const meetingScheduleMonthQuerySchema = z.object({
  month: z.string().refine(isRealLocalMonth, 'Use YYYY-MM'),
})
