import { describe, expect, it } from 'vitest'
import {
  getLegacyMeetingRedirectPath,
  getMeetingDetailBackPath,
  getMeetingDetailPath,
} from './meeting-video-navigation'

describe('meeting video navigation', () => {
  it('uses one canonical detail route for every meeting', () => {
    expect(getMeetingDetailPath('meeting-1')).toBe('/meetings/meeting-1')
    expect(getMeetingDetailPath('meeting-1', 'videos')).toBe('/meetings/meeting-1?from=videos')
    expect(getMeetingDetailBackPath('videos')).toBe('/meetings?tab=videos')
    expect(getMeetingDetailBackPath(null)).toBe('/meetings')
  })

  it('preserves the query string when redirecting an old watch URL', () => {
    expect(getLegacyMeetingRedirectPath('meeting 1', '?from=videos')).toBe(
      '/meetings/meeting%201?from=videos',
    )
  })
})
