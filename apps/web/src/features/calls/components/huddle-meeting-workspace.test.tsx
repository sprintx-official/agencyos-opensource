// @vitest-environment jsdom

import { renderToStaticMarkup } from 'react-dom/server'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it } from 'vitest'
import type { MeetingInfo } from '@/features/meetings/types'
import { HuddleMeetingWorkspace } from './huddle-meeting-workspace'

const meeting = {
  id: 'meeting-1',
  title: 'Design review',
  startTime: '2026-09-14T10:00:00.000Z',
  endTime: '2026-09-14T10:30:00.000Z',
  platform: 'OTHER',
  meetingType: 'HUDDLE',
  createdById: 'user-1',
  createdAt: '2026-09-14T10:00:00.000Z',
} satisfies MeetingInfo

describe('HuddleMeetingWorkspace', () => {
  it('renders a vertical dark workspace rail for a live call', () => {
    const queryClient = new QueryClient()
    queryClient.setQueryData(['meetings', meeting.id], meeting)

    const html = renderToStaticMarkup(
      <QueryClientProvider client={queryClient}>
        <HuddleMeetingWorkspace meetingId={meeting.id} open />
      </QueryClientProvider>,
    )

    expect(html).toContain('Agenda')
    expect(html).toContain('Notes')
    expect(html).toContain('data-huddle-workspace="true"')
    expect(html).toContain('min-h-[22rem]')
    expect(html).not.toContain('Meeting workspace')
  })
})
