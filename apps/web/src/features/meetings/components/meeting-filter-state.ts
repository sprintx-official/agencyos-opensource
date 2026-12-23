import { MEETING_PLATFORMS, MEETING_TYPES } from '@agencyos/types'

export interface MeetingFilters {
  accountId: string
  projectId: string
  meetingType: string
  platform: string
  dateFrom: string
  dateTo: string
  participantId: string
}

export const EMPTY_MEETING_FILTERS: MeetingFilters = {
  accountId: '',
  projectId: '',
  meetingType: '',
  platform: '',
  dateFrom: '',
  dateTo: '',
  participantId: '',
}

const FILTER_KEYS = [
  'accountId',
  'projectId',
  'meetingType',
  'platform',
  'dateFrom',
  'dateTo',
  'participantId',
] as const

const isLocalDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value)

export function getMeetingFilterState(params: URLSearchParams): {
  search: string
  filters: MeetingFilters
} {
  const meetingType = params.get('meetingType') ?? ''
  const platform = params.get('platform') ?? ''
  const dateFrom = params.get('dateFrom') ?? ''
  const dateTo = params.get('dateTo') ?? ''

  return {
    search: params.get('q')?.trim() ?? '',
    filters: {
      accountId: params.get('accountId')?.trim() ?? '',
      projectId: params.get('projectId')?.trim() ?? '',
      meetingType: MEETING_TYPES.includes(meetingType as (typeof MEETING_TYPES)[number])
        ? meetingType
        : '',
      platform: MEETING_PLATFORMS.includes(platform as (typeof MEETING_PLATFORMS)[number])
        ? platform
        : '',
      dateFrom: isLocalDate(dateFrom) ? dateFrom : '',
      dateTo: isLocalDate(dateTo) ? dateTo : '',
      participantId: params.get('participant')?.trim() ?? '',
    },
  }
}

export function setMeetingFilterSearchParams(
  current: URLSearchParams,
  state: { search: string; filters: MeetingFilters },
): URLSearchParams {
  const next = new URLSearchParams(current)
  next.delete('q')
  for (const key of FILTER_KEYS) next.delete(key === 'participantId' ? 'participant' : key)

  const search = state.search.trim()
  if (search) next.set('q', search)
  for (const key of FILTER_KEYS) {
    const value = state.filters[key].trim()
    if (value) next.set(key === 'participantId' ? 'participant' : key, value)
  }
  return next
}

export function hasMeetingFilters(filters: MeetingFilters): boolean {
  return FILTER_KEYS.some((key) => Boolean(filters[key].trim()))
}
