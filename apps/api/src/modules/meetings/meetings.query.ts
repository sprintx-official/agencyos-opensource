import {
  MEETING_PLATFORMS,
  MEETING_TYPES,
  type MeetingPlatform,
  type MeetingType,
} from '@agencyos/types'

interface MeetingListQueryInput {
  page?: unknown
  limit?: unknown
  search?: unknown
  accountId?: unknown
  projectId?: unknown
  meetingType?: unknown
  platform?: unknown
  dateFrom?: unknown
  dateTo?: unknown
  participantUserId?: unknown
  participantTeamId?: unknown
  participantContactId?: unknown
  scheduled?: unknown
  scheduleId?: unknown
}

interface NormalizedMeetingListQuery {
  page: number
  limit: number
  search?: string
  accountId?: string
  projectId?: string
  meetingType?: MeetingType
  platform?: MeetingPlatform
  dateFrom?: Date
  dateTo?: Date
  participantUserId?: string
  participantTeamId?: string
  participantContactId?: string
  scheduled?: boolean
  scheduleId?: string
}

const DEFAULT_PAGE = 1
const DEFAULT_LIMIT = 50
const MAX_LIMIT = 100

function queryValue(value: unknown): string | undefined {
  if (Array.isArray(value)) return queryValue(value[0])
  if (typeof value === 'string') return value
  if (typeof value === 'number') return String(value)
  return undefined
}

function positiveIntegerParam(value: unknown, fallback: number): number {
  const raw = queryValue(value)
  if (!raw) return fallback

  const parsed = Number(raw)
  if (!Number.isInteger(parsed) || parsed <= 0) return fallback
  return parsed
}

function optionalTextParam(value: unknown): string | undefined {
  const raw = queryValue(value)
  if (!raw) return undefined

  const trimmed = raw.trim()
  return trimmed || undefined
}

function booleanTrueParam(value: unknown): boolean | undefined {
  const raw = queryValue(value)
  return raw === 'true' ? true : undefined
}

function enumParam<T extends string>(value: unknown, allowed: readonly T[]): T | undefined {
  const raw = optionalTextParam(value)
  return raw && allowed.includes(raw as T) ? (raw as T) : undefined
}

function dateParam(value: unknown): Date | undefined {
  const raw = optionalTextParam(value)
  if (!raw) return undefined
  const date = new Date(raw)
  return Number.isFinite(date.getTime()) ? date : undefined
}

export function normalizeMeetingListQuery(
  input: MeetingListQueryInput,
): NormalizedMeetingListQuery {
  const page = positiveIntegerParam(input.page, DEFAULT_PAGE)
  const limit = Math.min(positiveIntegerParam(input.limit, DEFAULT_LIMIT), MAX_LIMIT)
  const search = optionalTextParam(input.search)
  const accountId = optionalTextParam(input.accountId)
  const projectId = optionalTextParam(input.projectId)
  const meetingType = enumParam(input.meetingType, MEETING_TYPES)
  const platform = enumParam(input.platform, MEETING_PLATFORMS)
  const dateFrom = dateParam(input.dateFrom)
  const dateTo = dateParam(input.dateTo)
  const participantUserId = optionalTextParam(input.participantUserId)
  const participantTeamId = optionalTextParam(input.participantTeamId)
  const participantContactId = optionalTextParam(input.participantContactId)
  const scheduled = booleanTrueParam(input.scheduled)
  const scheduleId = optionalTextParam(input.scheduleId)

  return {
    page,
    limit,
    ...(search ? { search } : {}),
    ...(accountId ? { accountId } : {}),
    ...(projectId ? { projectId } : {}),
    ...(meetingType ? { meetingType } : {}),
    ...(platform ? { platform } : {}),
    ...(dateFrom ? { dateFrom } : {}),
    ...(dateTo ? { dateTo } : {}),
    ...(participantUserId ? { participantUserId } : {}),
    ...(participantTeamId ? { participantTeamId } : {}),
    ...(participantContactId ? { participantContactId } : {}),
    ...(scheduled ? { scheduled } : {}),
    ...(scheduleId ? { scheduleId } : {}),
  }
}
