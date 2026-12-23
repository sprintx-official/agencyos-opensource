import { describe, expect, it } from 'vitest'
import type { ChannelAnalytics } from '@agencyos/types'
import {
  calculateCtr,
  formatCtr,
  getAnalyticsParams,
  getAnalyticsRangeLabel,
  getPresetDateRange,
  normalizeAnalyticsRows,
  parseAnalyticsMetric,
} from './sales-channel-analytics'

describe('sales channel analytics ranges', () => {
  it.each([
    ['7d', '2026-08-13'],
    ['30d', '2026-07-21'],
    ['90d', '2026-05-22'],
  ] as const)('returns an inclusive %s range', (preset, startDate) => {
    expect(getPresetDateRange(preset, new Date(2026, 7, 19))).toEqual({
      preset,
      startDate,
      endDate: '2026-08-19',
    })
  })

  it('omits date parameters for all-time analytics', () => {
    expect(getAnalyticsParams({ preset: 'all', startDate: '', endDate: '' })).toEqual({})
  })

  it('uses both date parameters for bounded analytics', () => {
    expect(
      getAnalyticsParams({
        preset: 'custom',
        startDate: '2026-01-02',
        endDate: '2026-03-04',
      }),
    ).toEqual({ startDate: '2026-01-02', endDate: '2026-03-04' })
  })

  it('labels all-time and custom ranges for the chart title', () => {
    expect(getAnalyticsRangeLabel({ preset: 'all', startDate: '', endDate: '' })).toBe('All Time')
    expect(
      getAnalyticsRangeLabel({
        preset: 'custom',
        startDate: '2026-01-02',
        endDate: '2026-03-04',
      }),
    ).toBe('Jan 2, 2026 – Mar 4, 2026')
  })
})

describe('sales channel CTR', () => {
  it('calculates and formats CTR from clicks and impressions', () => {
    expect(calculateCtr(2, 100)).toBe(2)
    expect(formatCtr(1, 118)).toBe('0.85%')
  })

  it('returns zero CTR when impressions are zero', () => {
    expect(calculateCtr(2, 0)).toBe(0)
    expect(formatCtr(2, 0)).toBe('0.00%')
  })

  it('sorts analytics by date and adds a daily CTR', () => {
    const later = analytics({ id: 'later', date: '2026-08-19T00:00:00.000Z', clicks: 3 })
    const earlier = analytics({ id: 'earlier', date: '2026-08-18T00:00:00.000Z', clicks: 2 })

    expect(normalizeAnalyticsRows([later, earlier])).toEqual([
      expect.objectContaining({ id: 'earlier', label: 'Aug 18', ctr: 2 }),
      expect.objectContaining({ id: 'later', label: 'Aug 19', ctr: 3 }),
    ])
  })
})

describe('analytics metric editing', () => {
  it('turns blank values into null and parses valid metrics', () => {
    expect(parseAnalyticsMetric('', 'integer')).toBeNull()
    expect(parseAnalyticsMetric('  ', 'decimal')).toBeNull()
    expect(parseAnalyticsMetric('12', 'integer')).toBe(12)
    expect(parseAnalyticsMetric('12.50', 'decimal')).toBe(12.5)
  })

  it('rejects fractional count metrics', () => {
    expect(() => parseAnalyticsMetric('1.5', 'integer')).toThrow('whole number')
  })

  it('rejects negative and non-numeric metrics', () => {
    expect(() => parseAnalyticsMetric('-1', 'decimal')).toThrow('zero or greater')
    expect(() => parseAnalyticsMetric('nope', 'integer')).toThrow('zero or greater')
  })
})

function analytics(overrides: Partial<ChannelAnalytics>): ChannelAnalytics {
  return {
    id: 'analytics-1',
    channelId: 'channel-1',
    date: '2026-08-19T00:00:00.000Z',
    impressions: 100,
    clicks: 1,
    conversions: 0,
    spend: '0',
    metadata: null,
    createdById: 'user-1',
    createdAt: '2026-08-19T00:00:00.000Z',
    updatedAt: '2026-08-19T00:00:00.000Z',
    ...overrides,
  }
}
