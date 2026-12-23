// @vitest-environment jsdom

import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it } from 'vitest'
import type { MeetingInfo } from '../types'
import { CompletedMeetingContent } from './completed-meeting-content'

const meeting = {
  id: 'meeting-1',
  title: 'Quarterly planning',
  startTime: '2026-09-05T10:00:00.000Z',
  endTime: '2026-09-05T10:30:00.000Z',
  platform: 'GOOGLE_MEET',
  meetingType: 'CLIENT_CALL',
  createdById: 'user-1',
  createdAt: '2026-09-01T10:00:00.000Z',
} satisfies MeetingInfo

const relatedMeeting = {
  ...meeting,
  id: 'meeting-2',
  title: 'Related client call',
} satisfies MeetingInfo

describe('CompletedMeetingContent', () => {
  it('shows the completed transcript only once alongside agenda and notes', () => {
    const html = renderToStaticMarkup(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <CompletedMeetingContent
            meeting={{ ...meeting, transcript: 'Unique transcript content' }}
            source={null}
          />
        </MemoryRouter>
      </QueryClientProvider>,
    )

    expect(html.match(/Unique transcript content/g)).toHaveLength(1)
    expect(html).toContain('Meeting notes')
  })

  it('keeps the single-meeting page focused on the current meeting', () => {
    const queryClient = new QueryClient()
    queryClient.setQueryData(
      ['meetings', { tab: 'videos', view: 'related-recordings' }],
      [relatedMeeting],
    )

    const html = renderToStaticMarkup(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <CompletedMeetingContent meeting={meeting} source="videos" />
        </MemoryRouter>
      </QueryClientProvider>,
    )

    expect(html).toContain('Quarterly planning')
    expect(html).not.toContain('More videos')
    expect(html).not.toContain('Related client call')
  })
})
