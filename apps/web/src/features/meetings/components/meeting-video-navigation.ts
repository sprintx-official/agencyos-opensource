export type MeetingVideoSourceTab = 'videos'

export function getMeetingDetailPath(meetingId: string, sourceTab?: MeetingVideoSourceTab): string {
  const path = `/meetings/${encodeURIComponent(meetingId)}`
  return sourceTab ? `${path}?from=${sourceTab}` : path
}

export function getMeetingDetailBackPath(sourceTab: string | null | undefined): string {
  return sourceTab === 'videos' ? '/meetings?tab=videos' : '/meetings'
}

export function getLegacyMeetingRedirectPath(meetingId: string, search: string): string {
  return `${getMeetingDetailPath(meetingId)}${search}`
}
