interface MeetingFormTimeValues {
  startTime: string
  endTime: string
}

export interface MeetingFormValues extends MeetingFormTimeValues {
  title: string
  platform: string
  meetingType: string
  meetingLink: string
  accountId: string
  projectId: string
  attendees?: MeetingAttendeeInput[]
}

interface MeetingFormPayload extends MeetingFormTimeValues {
  title: string
  platform: string
  meetingType: string
  meetingLink: string
  accountId: string
  projectId: string
  attendees?: MeetingAttendeeInput[]
}

interface MeetingAttendeeInput {
  userId?: string
  accountContactId?: string
  externalName?: string
}

function parseFormDate(value: string, wallClock = false): Date | null {
  const date = new Date(wallClock ? `${value}Z` : value)
  return Number.isFinite(date.getTime()) ? date : null
}

export function getMeetingFormTimeValidationError(
  values: MeetingFormTimeValues,
  wallClock = false,
): string | null {
  if (!values.startTime) return 'Start time is required'
  const startDate = parseFormDate(values.startTime, wallClock)
  if (!startDate) return 'Start time is invalid'

  if (!values.endTime) return 'End time is required'
  const endDate = parseFormDate(values.endTime, wallClock)
  if (!endDate) return 'End time is invalid'

  if (endDate <= startDate) return 'End time must be after start time'

  return null
}

export function toMeetingFormPayloadTimes(values: MeetingFormTimeValues): MeetingFormTimeValues {
  const startDate = parseFormDate(values.startTime)
  const endDate = parseFormDate(values.endTime)
  const validationError = getMeetingFormTimeValidationError(values)
  if (validationError || !startDate || !endDate)
    throw new Error(validationError ?? 'Invalid meeting time')

  return {
    startTime: startDate.toISOString(),
    endTime: endDate.toISOString(),
  }
}

export function toMeetingFormPayload(values: MeetingFormValues): MeetingFormPayload {
  return {
    ...values,
    ...toMeetingFormPayloadTimes(values),
    title: values.title.trim(),
    accountId: values.accountId.trim(),
    projectId: values.projectId.trim(),
    meetingLink: values.meetingLink.trim(),
    ...(values.attendees ? { attendees: values.attendees } : {}),
  }
}
