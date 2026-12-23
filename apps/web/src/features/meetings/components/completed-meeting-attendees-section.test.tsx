// @vitest-environment jsdom

import { renderToStaticMarkup } from 'react-dom/server'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it } from 'vitest'
import type { MeetingInfo } from '../types'
import { CompletedMeetingAttendeesSection } from './completed-meeting-attendees-section'

const meeting = {
  id: 'meeting-1',
  title: 'Weekly sync',
  startTime: '2026-09-07T16:00:00.000Z',
  endTime: '2026-09-07T16:30:00.000Z',
  platform: 'OTHER',
  meetingType: 'TEAM_MEETING',
  accountId: null,
  createdById: 'user-1',
  createdAt: '2026-09-01T10:00:00.000Z',
  attendees: [],
} satisfies MeetingInfo

describe('CompletedMeetingAttendeesSection', () => {
  it('keeps attendee editing unavailable for read-only users', () => {
    const html = renderToStaticMarkup(
      <QueryClientProvider client={new QueryClient()}>
        <CompletedMeetingAttendeesSection meeting={meeting} canManage={false} onSaved={() => {}} />
      </QueryClientProvider>,
    )

    expect(html).toContain('No attendees')
    expect(html).not.toContain('Edit attendees')
  })

  it('renders participant controls while editing', () => {
    const html = renderToStaticMarkup(
      <QueryClientProvider client={new QueryClient()}>
        <CompletedMeetingAttendeesSection
          meeting={meeting}
          canManage
          initialEditing
          onSaved={() => {}}
        />
      </QueryClientProvider>,
    )

    expect(html).toContain('Add team participant')
    expect(html).toContain('Save changes')
  })
})
