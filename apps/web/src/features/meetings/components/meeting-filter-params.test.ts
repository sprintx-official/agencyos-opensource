import { describe, expect, it } from 'vitest'
import {
  getMeetingListFilterParams,
  getMeetingSearchFilterParams,
  getMeetingVideoGridParams,
  getParticipantFilterParams,
} from './meeting-filter-params'

describe('getMeetingSearchFilterParams', () => {
  it('trims meeting search before sending API params', () => {
    expect(getMeetingSearchFilterParams(' client sync ')).toEqual({ search: 'client sync' })
  })

  it('returns no search param for blank meeting search text', () => {
    expect(getMeetingSearchFilterParams(null)).toEqual({})
    expect(getMeetingSearchFilterParams('')).toEqual({})
    expect(getMeetingSearchFilterParams('   ')).toEqual({})
  })
})

describe('getParticipantFilterParams', () => {
  it('maps user participant filters to participantUserId', () => {
    expect(getParticipantFilterParams('user-1')).toEqual({ participantUserId: 'user-1' })
    expect(getParticipantFilterParams(' user-1 ')).toEqual({ participantUserId: 'user-1' })
  })

  it('maps team participant filters to participantTeamId', () => {
    expect(getParticipantFilterParams('team:team-1')).toEqual({ participantTeamId: 'team-1' })
    expect(getParticipantFilterParams(' team:team-1 ')).toEqual({ participantTeamId: 'team-1' })
  })

  it('returns no params when no participant filter is selected', () => {
    expect(getParticipantFilterParams(null)).toEqual({})
    expect(getParticipantFilterParams('')).toEqual({})
    expect(getParticipantFilterParams('   ')).toEqual({})
    expect(getParticipantFilterParams('team:')).toEqual({})
  })
})

describe('getMeetingVideoGridParams', () => {
  it('requests only recorded scheduled meetings for scheduled video tabs', () => {
    expect(
      getMeetingVideoGridParams({
        search: ' closing ',
        participantUserId: 'team:team-1',
        scheduledOnly: true,
      }),
    ).toEqual({
      hasRecording: 'true',
      search: 'closing',
      participantTeamId: 'team-1',
      scheduled: 'true',
    })
  })
})

describe('getMeetingListFilterParams', () => {
  it('serializes expanded filters and local date boundaries', () => {
    expect(
      getMeetingListFilterParams({
        search: ' client ',
        filters: {
          accountId: 'account-1',
          projectId: 'project-1',
          meetingType: 'CLIENT_CALL',
          platform: 'ZOOM',
          dateFrom: '2026-07-01',
          dateTo: '2026-07-31',
          participantId: 'contact:contact-1',
        },
      }),
    ).toEqual({
      search: 'client',
      accountId: 'account-1',
      projectId: 'project-1',
      meetingType: 'CLIENT_CALL',
      platform: 'ZOOM',
      dateFrom: new Date('2026-07-01T00:00:00').toISOString(),
      dateTo: new Date('2026-07-31T23:59:59.999').toISOString(),
      participantContactId: 'contact-1',
    })
  })
})
