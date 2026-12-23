import { describe, expect, it } from 'vitest'
import { getHuddleStartedAtMs } from './huddle-time'

describe('getHuddleStartedAtMs', () => {
  it('uses the server start time when it is valid', () => {
    const fallback = Date.parse('2026-06-15T08:10:00.000Z')

    expect(getHuddleStartedAtMs('2026-06-15T08:00:00.000Z', fallback)).toBe(
      Date.parse('2026-06-15T08:00:00.000Z'),
    )
  })

  it('falls back when the server start time is missing or invalid', () => {
    const fallback = Date.parse('2026-06-15T08:10:00.000Z')

    expect(getHuddleStartedAtMs(undefined, fallback)).toBe(fallback)
    expect(getHuddleStartedAtMs('not-a-date', fallback)).toBe(fallback)
  })
})
