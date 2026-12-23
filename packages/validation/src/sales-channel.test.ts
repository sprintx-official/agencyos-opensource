import { describe, expect, it } from 'vitest'
import { channelAnalyticsEntriesQuerySchema, updateChannelAnalyticsSchema } from './sales-channel'

describe('channel analytics entry queries', () => {
  it('coerces pagination and keeps date filters', () => {
    expect(
      channelAnalyticsEntriesQuerySchema.parse({
        startDate: '2026-08-01',
        endDate: '2026-08-19',
        page: '2',
        limit: '20',
      }),
    ).toEqual({
      startDate: '2026-08-01',
      endDate: '2026-08-19',
      page: 2,
      limit: 20,
    })
  })

  it('defaults to the first 20 entries', () => {
    expect(channelAnalyticsEntriesQuerySchema.parse({})).toEqual({ page: 1, limit: 20 })
  })

  it('rejects invalid pagination boundaries', () => {
    expect(channelAnalyticsEntriesQuerySchema.safeParse({ page: 0 }).success).toBe(false)
    expect(channelAnalyticsEntriesQuerySchema.safeParse({ limit: 101 }).success).toBe(false)
  })
})

describe('channel analytics entry updates', () => {
  it('accepts nullable metric corrections and valid dates', () => {
    expect(updateChannelAnalyticsSchema.parse({ clicks: null })).toEqual({ clicks: null })
    expect(updateChannelAnalyticsSchema.parse({ date: '2026-08-18', spend: 12.5 })).toEqual({
      date: '2026-08-18',
      spend: 12.5,
    })
  })

  it('rejects invalid metrics', () => {
    expect(updateChannelAnalyticsSchema.safeParse({ impressions: 1.5 }).success).toBe(false)
    expect(updateChannelAnalyticsSchema.safeParse({ clicks: -1 }).success).toBe(false)
    expect(updateChannelAnalyticsSchema.safeParse({ spend: -0.01 }).success).toBe(false)
  })

  it('rejects empty updates and invalid dates', () => {
    expect(updateChannelAnalyticsSchema.safeParse({}).success).toBe(false)
    expect(updateChannelAnalyticsSchema.safeParse({ date: 'not-a-date' }).success).toBe(false)
  })
})
