import { describe, expect, it } from 'vitest'
import {
  externalMeetingLinkSchema,
  quickMeetingRecordingSchema,
} from './external-meeting-recording'

describe('external meeting links', () => {
  it.each([
    ['ZOOM', 'https://us06web.zoom.us/j/123456789?pwd=secret'],
    ['GOOGLE_MEET', 'https://meet.google.com/abc-defg-hij'],
    ['TEAMS', 'https://teams.microsoft.com/l/meetup-join/19%3ameeting_test/0?context=x'],
    ['TEAMS', 'https://teams.microsoft.com/meet/1234567890123?p=secret'],
    ['TEAMS', 'https://teams.live.com/meet/1234567890123?p=secret'],
  ])('accepts %s join links', (platform, meetingLink) => {
    expect(externalMeetingLinkSchema.safeParse({ platform, meetingLink }).success).toBe(true)
  })

  it.each([
    ['ZOOM', 'https://zoom.us.attacker.test/j/123456789'],
    ['ZOOM', 'https://attacker.zoom.us.attacker.test/j/123456789'],
    ['ZOOM', 'http://zoom.us/j/123456789'],
    ['ZOOM', 'https://user:password@zoom.us/j/123456789'],
    ['ZOOM', 'https://zoom.us:8443/j/123456789'],
    ['ZOOM', 'https://zoom.us/account/settings'],
    ['GOOGLE_MEET', 'https://meet.google.com/'],
    ['GOOGLE_MEET', 'https://zoom.us/j/123456789'],
    ['TEAMS', 'https://teams.microsoft.com/anything'],
    ['OTHER', 'https://zoom.us/j/123456789'],
  ])('rejects unsafe or mismatched %s links', (platform, meetingLink) => {
    expect(externalMeetingLinkSchema.safeParse({ platform, meetingLink }).success).toBe(false)
  })
})

describe('quick meeting recording', () => {
  const requestId = '3b35acaa-8afb-48ba-9e08-1e0b18adbf4d'
  it.each([
    ['https://meet.google.com/zdd-asoj-vch', 'GOOGLE_MEET'],
    ['https://zoom.us/j/123456789?pwd=secret', 'ZOOM'],
    ['https://teams.microsoft.com/meet/123456789', 'TEAMS'],
  ])('detects %s without a platform selection', (meetingLink, platform) => {
    expect(
      quickMeetingRecordingSchema.parse({ meetingLink: ` ${meetingLink} `, requestId }),
    ).toEqual({ meetingLink, requestId, platform })
  })
  it.each([
    'http://meet.google.com/zdd-asoj-vch',
    'https://meet.google.com.evil.com/zdd-asoj-vch',
    'https://user:pass@zoom.us/j/123456789',
    'https://example.com/meeting',
  ])('rejects unsafe or unsupported URLs %s', (meetingLink) => {
    expect(quickMeetingRecordingSchema.safeParse({ meetingLink, requestId }).success).toBe(false)
  })
  it('requires a valid idempotency UUID', () => {
    expect(
      quickMeetingRecordingSchema.safeParse({
        meetingLink: 'https://meet.google.com/zdd-asoj-vch',
        requestId: 'invalid',
      }).success,
    ).toBe(false)
  })
})
