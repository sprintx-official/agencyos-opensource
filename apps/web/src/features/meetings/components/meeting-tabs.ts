export type MeetingTabKey = 'all' | 'upcoming' | 'past' | 'transcripts' | 'videos' | 'schedules'

interface MeetingTabItem {
  key: MeetingTabKey
  label: string
}

export const MEETING_TAB_KEYS: MeetingTabKey[] = [
  'all',
  'upcoming',
  'past',
  'transcripts',
  'videos',
  'schedules',
]

export function getMeetingTabs(role: string | null | undefined): MeetingTabItem[] {
  const tabs: MeetingTabItem[] = [
    { key: 'all', label: 'All' },
    { key: 'upcoming', label: 'Upcoming' },
    { key: 'past', label: 'Past' },
    { key: 'transcripts', label: 'With Transcripts' },
    { key: 'videos', label: 'Meetings Videos' },
  ]
  if (role === 'OWNER' || role === 'HR') tabs.push({ key: 'schedules', label: 'Schedules' })
  return tabs
}
