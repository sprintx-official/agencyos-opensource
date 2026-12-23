import type { MeetingFilters } from './meeting-filter-state'

export function getMeetingSearchFilterParams(search: string | null): Record<string, string> {
  const selected = search?.trim()
  return selected ? { search: selected } : {}
}

export function getParticipantFilterParams(participantId: string | null): Record<string, string> {
  const selected = participantId?.trim()
  if (!selected) return {}

  if (selected.startsWith('team:')) {
    const teamId = selected.slice(5).trim()
    return teamId ? { participantTeamId: teamId } : {}
  }

  if (selected.startsWith('contact:')) {
    const contactId = selected.slice(8).trim()
    return contactId ? { participantContactId: contactId } : {}
  }

  return { participantUserId: selected }
}

export function getMeetingListFilterParams(input: {
  search: string | null
  filters: MeetingFilters
}): Record<string, string> {
  const { filters } = input
  return {
    ...getMeetingSearchFilterParams(input.search),
    ...(filters.accountId ? { accountId: filters.accountId } : {}),
    ...(filters.projectId ? { projectId: filters.projectId } : {}),
    ...(filters.meetingType ? { meetingType: filters.meetingType } : {}),
    ...(filters.platform ? { platform: filters.platform } : {}),
    ...(filters.dateFrom
      ? { dateFrom: new Date(`${filters.dateFrom}T00:00:00`).toISOString() }
      : {}),
    ...(filters.dateTo ? { dateTo: new Date(`${filters.dateTo}T23:59:59.999`).toISOString() } : {}),
    ...getParticipantFilterParams(filters.participantId),
  }
}

export function getMeetingVideoGridParams(input: {
  search: string | null
  participantUserId: string | null
  filters?: MeetingFilters
  scheduledOnly?: boolean
}): Record<string, string> {
  return {
    hasRecording: 'true',
    ...(input.filters
      ? getMeetingListFilterParams({ search: input.search, filters: input.filters })
      : {
          ...getMeetingSearchFilterParams(input.search),
          ...getParticipantFilterParams(input.participantUserId),
        }),
    ...(input.scheduledOnly ? { scheduled: 'true' } : {}),
  }
}
