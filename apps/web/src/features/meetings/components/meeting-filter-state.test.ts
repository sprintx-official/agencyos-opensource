import { describe, expect, it } from 'vitest'
import {
  EMPTY_MEETING_FILTERS,
  getMeetingFilterState,
  setMeetingFilterSearchParams,
} from './meeting-filter-state'

describe('meeting filter URL state', () => {
  it('reads supported filters and ignores invalid enums', () => {
    const state = getMeetingFilterState(
      new URLSearchParams(
        'q=client&accountId=a1&meetingType=CLIENT_CALL&platform=ZOOM&dateFrom=2026-07-01&participant=team:t1',
      ),
    )

    expect(state).toEqual({
      search: 'client',
      filters: {
        ...EMPTY_MEETING_FILTERS,
        accountId: 'a1',
        meetingType: 'CLIENT_CALL',
        platform: 'ZOOM',
        dateFrom: '2026-07-01',
        participantId: 'team:t1',
      },
    })
    expect(
      getMeetingFilterState(new URLSearchParams('meetingType=BAD&platform=BAD')).filters,
    ).toEqual(EMPTY_MEETING_FILTERS)
  })

  it('writes filters while preserving tab and selected meeting', () => {
    const params = setMeetingFilterSearchParams(new URLSearchParams('tab=past&id=m1'), {
      search: ' sync ',
      filters: { ...EMPTY_MEETING_FILTERS, projectId: 'p1' },
    })

    expect(params.toString()).toBe('tab=past&id=m1&q=sync&projectId=p1')
  })
})
