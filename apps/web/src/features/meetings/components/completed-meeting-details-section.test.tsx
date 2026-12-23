// @vitest-environment jsdom

import { renderToStaticMarkup } from 'react-dom/server'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it } from 'vitest'
import type { MeetingInfo } from '../types'
import { CompletedMeetingDetailsSection } from './completed-meeting-details-section'

const meeting = {
  id: 'meeting-1',
  title: 'Weekly sync',
  startTime: '2026-09-07T16:00:00.000Z',
  endTime: '2026-09-07T16:30:00.000Z',
  platform: 'OTHER',
  meetingType: 'TEAM_MEETING',
  meetingLink: 'https://meet.example.com/weekly',
  createdById: 'user-1',
  createdAt: '2026-09-01T10:00:00.000Z',
} satisfies MeetingInfo

describe('CompletedMeetingDetailsSection', () => {
  it('keeps details read-only for users without management access', () => {
    const html = renderToStaticMarkup(
      <QueryClientProvider client={new QueryClient()}>
        <CompletedMeetingDetailsSection meeting={meeting} canManage={false} onSaved={() => {}} />
      </QueryClientProvider>,
    )

    expect(html).toContain('Weekly sync')
    expect(html).not.toContain('Edit meeting details')
  })

  it('renders inline save and cancel actions while editing', () => {
    const html = renderToStaticMarkup(
      <QueryClientProvider client={new QueryClient()}>
        <CompletedMeetingDetailsSection
          meeting={meeting}
          canManage
          initialEditing
          onSaved={() => {}}
        />
      </QueryClientProvider>,
    )

    expect(html).toContain('Save changes')
    expect(html).toContain('Cancel')
  })
})
