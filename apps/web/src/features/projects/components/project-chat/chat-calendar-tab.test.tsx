// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const api = vi.hoisted(() => ({
  get: vi.fn(() => Promise.resolve({ data: { data: [] } })),
}))

vi.mock('@/shared/lib/api', () => ({ api }))

vi.mock('@tanstack/react-query', () => ({
  useQuery: ({ queryFn, queryKey }: { queryFn: () => unknown; queryKey: unknown[] }) => {
    void queryKey
    void queryFn()
    return { data: undefined, isLoading: false }
  },
}))

vi.mock('@/shared/lib/auth', () => ({
  useAuthStore: (selector: (state: unknown) => unknown) =>
    selector({ user: { id: 'me-1', firstName: 'Me', lastName: 'User' } }),
}))

vi.mock('./project-calendar-week', () => ({
  ProjectCalendarWeek: ({
    projectId,
    onItemClick,
  }: {
    projectId: string
    onItemClick?: (item: typeof meetingItem) => void
  }) => (
    <div data-testid="project-week" data-project={projectId}>
      <button type="button" onClick={() => onItemClick?.(meetingItem)}>
        Select project meeting
      </button>
    </div>
  ),
}))

vi.mock('./calendar-day-grid', () => ({
  CalendarDayGrid: ({
    columns,
  }: {
    columns: Array<{ id: string; label: string; onSlotClick?: (time: Date) => void }>
  }) => (
    <div data-testid="day-grid" data-columns={columns.map((c) => c.label).join('|')}>
      {columns.map((column) =>
        column.onSlotClick ? (
          <button
            key={column.id}
            data-testid={`slot-${column.id}`}
            onClick={() => column.onSlotClick?.(new Date('2026-09-03T14:00:00.000Z'))}
          />
        ) : null,
      )}
    </div>
  ),
}))

vi.mock('./calendar-range-nav', () => ({
  CalendarRangeNav: ({ label }: { label: string }) => <div data-testid="range-nav">{label}</div>,
}))

vi.mock('@/features/calendar/components/calendar-create-dialog', () => ({
  CalendarCreateDialog: ({
    slot,
  }: {
    slot: {
      startTime: string
      attendees?: { userId: string; name: string }[]
      projectId?: string
    }
  }) => (
    <div
      data-testid="create-dialog"
      data-start={slot.startTime}
      data-attendees={(slot.attendees ?? []).map((a) => a.userId).join(',')}
      data-attendee-names={(slot.attendees ?? []).map((a) => a.name).join(',')}
      data-project={slot.projectId ?? ''}
    />
  ),
}))

vi.mock('react-router', () => ({ useNavigate: () => vi.fn() }))

import { ChatCalendarTab } from './chat-calendar-tab'

const roots: Root[] = []

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
  api.get.mockClear()
})

function render(element: React.ReactElement) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  act(() => root.render(element))
  return container
}

const other = {
  id: 'user-9',
  firstName: 'Henry',
  lastName: 'Brooks',
  avatarUrl: null,
} as never

describe('ChatCalendarTab', () => {
  it('renders the project week grid for a project conversation', () => {
    const container = render(<ChatCalendarTab projectId="project-1" />)

    expect(
      container.querySelector('[data-testid="project-week"]')?.getAttribute('data-project'),
    ).toBe('project-1')
  })

  it('opens meeting details from a project chat calendar item', () => {
    const container = render(<ChatCalendarTab projectId="project-1" />)
    const meeting = [...container.querySelectorAll('button')].find(
      (button) => button.textContent === 'Select project meeting',
    )

    act(() => meeting?.click())

    expect(document.querySelector('[role="dialog"]')).not.toBeNull()
    expect(document.body.textContent).toContain('Internal demo')
    expect(document.body.textContent).toContain('Chat Project')
  })

  it('renders both people as columns in a DM', () => {
    const container = render(<ChatCalendarTab dmUser={other} />)

    expect(container.querySelector('[data-testid="day-grid"]')?.getAttribute('data-columns')).toBe(
      'You|Henry Brooks',
    )
  })

  it('asks only for the other member availability, never their event details', () => {
    render(<ChatCalendarTab dmUser={other} />)

    const availability = api.get.mock.calls.find(([url]) => url === '/calendar/availability')
    expect(availability?.[1].params.userIds).toBe('user-9')

    const timeline = api.get.mock.calls.find(([url]) => url === '/calendar/timeline')
    expect(timeline?.[1].params.assignedTo).toBe('me')
  })

  it('renders nothing when a DM has no resolved member yet', () => {
    expect(render(<ChatCalendarTab dmUser={null} />).innerHTML).toBe('')
  })

  it('opens the create dialog with the other member pre-filled as attendee when clicking your own column', () => {
    const container = render(<ChatCalendarTab dmUser={other} />)
    const slotButton = container.querySelector('[data-testid="slot-me-1"]') as HTMLButtonElement

    act(() => slotButton.click())

    const dialog = container.querySelector('[data-testid="create-dialog"]')
    expect(dialog?.getAttribute('data-start')).toBe('2026-09-03T14:00:00.000Z')
    expect(dialog?.getAttribute('data-attendees')).toBe('user-9')
    expect(dialog?.getAttribute('data-attendee-names')).toBe('Henry Brooks')
  })

  it('does not offer click-to-create on the other member column', () => {
    const container = render(<ChatCalendarTab dmUser={other} />)

    expect(container.querySelector('[data-testid="slot-user-9"]')).toBeNull()
  })
})

const meetingItem = {
  id: 'meeting-1',
  source: 'meeting' as const,
  title: 'Internal demo',
  startTime: '2026-09-07T10:15:00.000Z',
  endTime: '2026-09-07T13:18:00.000Z',
  isAllDay: false,
  sourceId: 'meeting-1',
  projectName: 'Chat Project',
  accountName: null,
  assignedTo: null,
  isCompleted: false,
  meetingLink: null,
  description: null,
}
