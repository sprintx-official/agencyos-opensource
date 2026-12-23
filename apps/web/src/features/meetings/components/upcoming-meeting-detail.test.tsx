// @vitest-environment jsdom

import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import type { MeetingInfo } from '../types'
import { UpcomingMeetingView } from './upcoming-meeting-detail'

const upcomingMeeting = {
  id: 'meeting-1',
  title: 'Quarterly planning',
  startTime: '2026-09-08T10:00:00.000Z',
  endTime: '2026-09-08T10:30:00.000Z',
  platform: 'GOOGLE_MEET',
  meetingType: 'CLIENT_CALL',
  meetingLink: 'https://meet.example/client',
  createdById: 'user-1',
  createdAt: '2026-09-01T10:00:00.000Z',
  sessionLabel: 'Q4 priorities',
  schedule: { agendaText: 'Review targets and agree on owners.' },
  account: { id: 'account-1', name: 'Acme' },
  project: { id: 'project-1', name: 'Growth' },
  attendees: [
    {
      id: 'attendee-1',
      userId: 'user-2',
      user: {
        id: 'user-2',
        firstName: 'Aisha',
        lastName: 'Kerr',
        role: 'BD',
      },
    },
  ],
} satisfies MeetingInfo

function renderView() {
  const queryClient = new QueryClient()
  return renderToStaticMarkup(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <UpcomingMeetingView
          meeting={upcomingMeeting}
          source="videos"
          timingLabel="Tomorrow"
          joinState={{ kind: 'external', label: 'Join meeting' }}
          isJoining={false}
          canManage
          onJoin={vi.fn()}
          onCopyLink={vi.fn()}
          onAddToCalendar={vi.fn()}
          onEdit={vi.fn()}
          onDelete={vi.fn()}
        />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('UpcomingMeetingView', () => {
  it('renders a focused pre-meeting brief', () => {
    const html = renderView()

    expect(html).toContain('Quarterly planning')
    expect(html).toContain('Upcoming')
    expect(html).toContain('Tomorrow')
    expect(html).toContain('Review targets and agree on owners.')
    expect(html).toContain('Acme')
    expect(html).toContain('Growth')
    expect(html).toContain('Aisha Kerr')
    expect(html).toContain('BD')
    expect(html).toContain('Google Meet')
    expect(html).toContain('30 min')
    expect(html).toContain('Client Call')
    expect(html).toContain('Join meeting')
    expect(html).toContain('Start meeting')
    expect(html).toContain('Record meeting audio')
    expect(html).toContain('Add agenda item')
    expect(html).toContain('aria-label="Agenda checklist"')
    expect(html).toContain('aria-label="Live notes"')
  })

  it('does not render post-meeting sections', () => {
    const html = renderView()

    expect(html).not.toContain('Recording')
    expect(html).not.toContain('Transcript')
    expect(html).not.toContain('Key outcomes')
    expect(html).not.toContain('Action items')
  })
})
