import { describe, expect, it } from 'vitest'
import { normalizeMeetingListQuery } from './meetings.query'

describe('normalizeMeetingListQuery', () => {
  it('uses safe defaults for missing or invalid pagination params', () => {
    expect(normalizeMeetingListQuery({})).toEqual({ page: 1, limit: 50 })
    expect(normalizeMeetingListQuery({ page: '-3', limit: '-10' })).toEqual({
      page: 1,
      limit: 50,
    })
    expect(normalizeMeetingListQuery({ page: '0', limit: '0' })).toEqual({ page: 1, limit: 50 })
  })

  it('caps oversized limits while preserving valid positive pages', () => {
    expect(normalizeMeetingListQuery({ page: '3', limit: '500' })).toEqual({
      page: 3,
      limit: 100,
    })
  })

  it('trims text filters and drops blank filter values', () => {
    const normalized = normalizeMeetingListQuery({
      search: '  kickoff  ',
      accountId: ' account-1 ',
      projectId: '   ',
      meetingType: [' HUDDLE '],
      participantUserId: ' user-1 ',
      participantTeamId: '',
    })

    expect(normalized).toMatchObject({
      page: 1,
      limit: 50,
      search: 'kickoff',
      accountId: 'account-1',
      meetingType: 'HUDDLE',
      participantUserId: 'user-1',
    })
    expect(normalized).not.toHaveProperty('projectId')
    expect(normalized).not.toHaveProperty('participantTeamId')
  })

  it('normalizes scheduled-only meeting filters', () => {
    expect(normalizeMeetingListQuery({ scheduled: 'true' })).toMatchObject({
      scheduled: true,
    })
    expect(normalizeMeetingListQuery({ scheduled: 'false' })).not.toHaveProperty('scheduled')
  })

  it('normalizes exact schedule filters', () => {
    expect(normalizeMeetingListQuery({ scheduleId: ' schedule-1 ' })).toMatchObject({
      scheduleId: 'schedule-1',
    })
    expect(normalizeMeetingListQuery({ scheduleId: '   ' })).not.toHaveProperty('scheduleId')
  })

  it('normalizes expanded meeting filters', () => {
    expect(
      normalizeMeetingListQuery({
        platform: ' ZOOM ',
        dateFrom: '2026-07-01T00:00:00.000Z',
        dateTo: '2026-07-31T23:59:59.999Z',
        participantContactId: ' contact-1 ',
      }),
    ).toMatchObject({
      platform: 'ZOOM',
      dateFrom: new Date('2026-07-01T00:00:00.000Z'),
      dateTo: new Date('2026-07-31T23:59:59.999Z'),
      participantContactId: 'contact-1',
    })
  })

  it('drops invalid enum and date filters', () => {
    expect(
      normalizeMeetingListQuery({
        meetingType: 'NOT_A_TYPE',
        platform: 'NOT_A_PLATFORM',
        dateFrom: 'not-a-date',
        dateTo: 'also-not-a-date',
      }),
    ).toEqual({ page: 1, limit: 50 })
  })
})
