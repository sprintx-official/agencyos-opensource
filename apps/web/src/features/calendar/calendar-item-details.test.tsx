// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  meetingItem: {
    id: 'meeting-1',
    source: 'meeting' as const,
    title: 'Weekly Sales Meeting',
    startTime: '2026-09-07T11:00:00.000Z',
    endTime: '2026-09-07T11:30:00.000Z',
    isAllDay: false,
    sourceId: 'meeting-1',
    projectName: 'Website redesign',
    accountName: 'Acme',
    assignedTo: { id: 'user-1', firstName: 'Ayesha', lastName: 'Kerr' },
    isCompleted: false,
    meetingLink: null,
    scheduleId: null,
    description: 'Discuss pipeline',
  },
  taskItem: {
    id: 'task-1',
    source: 'task' as const,
    title: 'Prepare sales deck',
    startTime: '2026-09-07T11:00:00.000Z',
    endTime: null,
    isAllDay: true,
    sourceId: 'task-1',
    projectName: 'Website redesign',
    accountName: 'Acme',
    assignedTo: { id: 'user-1', firstName: 'Ayesha', lastName: 'Kerr' },
    isCompleted: false,
    meetingLink: null,
    scheduleId: null,
    description: 'Prepare the material for the weekly review',
  },
  deliverableItem: {
    id: 'deliverable-deadline-1',
    source: 'deliverable_internal_deadline' as const,
    title: 'Complete website copy (internal deadline)',
    startTime: '2026-09-07T11:00:00.000Z',
    endTime: null,
    isAllDay: true,
    sourceId: 'deliverable-1',
    projectId: 'project-1',
    projectName: 'Website redesign',
    accountName: 'Acme',
    assignedTo: { id: 'user-1', firstName: 'Ayesha', lastName: 'Kerr' },
    isCompleted: false,
    meetingLink: null,
    scheduleId: null,
    description: null,
  },
  invalidateQueries: vi.fn(),
  navigate: vi.fn(),
  location: { pathname: '/calendar', search: '', hash: '', state: null, key: 'calendar' },
}))

vi.mock('@tanstack/react-query', () => ({
  useQuery: ({ queryKey }: { queryKey: string[] }) =>
    queryKey[0] === 'calendar-timeline'
      ? { data: [mocks.meetingItem], isLoading: false }
      : { data: [], isLoading: false },
  useMutation: () => ({ mutate: vi.fn(), isPending: false }),
  useQueryClient: () => ({ invalidateQueries: mocks.invalidateQueries }),
}))

vi.mock('@/shared/lib/api', () => ({ api: { get: vi.fn(), delete: vi.fn(), patch: vi.fn() } }))
vi.mock('@/shared/lib/auth', () => ({
  useAuthStore: (selector: (state: unknown) => unknown) =>
    selector({ user: { id: 'owner-1', role: 'OWNER' } }),
}))
vi.mock('@/features/calls/hooks/use-huddle', () => ({ useHuddleLobby: () => vi.fn() }))
vi.mock('@/features/teams/hooks/use-teams-query', () => ({
  useTeamsQuery: () => ({ data: [] }),
}))
vi.mock('@/features/meetings/api', () => ({ joinScheduledMeetingHuddle: vi.fn() }))
vi.mock('@/features/meetings/components/meeting-form-dialog', () => ({
  MeetingFormDialog: () => null,
}))
vi.mock('@/features/meetings/components/meeting-schedule-form-dialog', () => ({
  MeetingScheduleFormDialog: () => null,
}))
vi.mock('./components/event-form-dialog', () => ({ ReminderFormDialog: () => null }))
vi.mock('./components/calendar-toolbar', () => ({ CalendarToolbar: () => null }))
vi.mock('./components/calendar-add-menu', () => ({ CalendarAddMenu: () => null }))
vi.mock('./components/calendar-create-dialog', () => ({ CalendarCreateDialog: () => null }))
vi.mock('./components/calendar-context-menu', () => ({
  CalendarContextMenu: () => null,
  EmptySlotContextMenu: () => null,
}))
vi.mock('./components/week-view', () => ({
  WeekView: ({
    onItemClick,
  }: {
    onItemClick?:
      | ((
          item: typeof mocks.meetingItem | typeof mocks.taskItem | typeof mocks.deliverableItem,
        ) => void)
      | undefined
  }) => (
    <>
      <button type="button" onClick={() => onItemClick?.(mocks.meetingItem)}>
        Select meeting
      </button>
      <button type="button" onClick={() => onItemClick?.(mocks.taskItem)}>
        Select task
      </button>
      <button type="button" onClick={() => onItemClick?.(mocks.deliverableItem)}>
        Select deliverable
      </button>
    </>
  ),
}))
vi.mock('./components/month-view', () => ({ MonthView: () => null }))
vi.mock('./components/agenda-view', () => ({ AgendaView: () => null }))
vi.mock('react-router', () => ({
  useLocation: () => mocks.location,
  useNavigate: () => mocks.navigate,
}))

import { Calendar } from './index'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const roots: Root[] = []

Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: vi.fn().mockReturnValue({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }),
})

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
  vi.clearAllMocks()
})

describe('Calendar item details', () => {
  it('opens a meeting directly when a calendar view reports a meeting click', () => {
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    roots.push(root)
    act(() => root.render(<Calendar />))

    const selectButton = [...document.querySelectorAll('button')].find(
      (button) => button.textContent === 'Select meeting',
    )
    act(() => selectButton?.click())

    expect(mocks.navigate).toHaveBeenCalledWith('/meetings/meeting-1')
    expect(document.querySelector('[role="dialog"]')).toBeNull()
  })

  it('opens a task directly when a calendar view reports a task click', () => {
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    roots.push(root)
    act(() => root.render(<Calendar />))

    const selectButton = [...document.querySelectorAll('button')].find(
      (button) => button.textContent === 'Select task',
    )
    act(() => selectButton?.click())

    expect(mocks.navigate).toHaveBeenCalledWith('/tasks/task-1', {
      state: { backgroundLocation: mocks.location },
    })
    expect(document.querySelector('[role="dialog"]')).toBeNull()
  })

  it('opens a deliverable directly when a calendar view reports a deadline click', () => {
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    roots.push(root)
    act(() => root.render(<Calendar />))

    const selectButton = [...document.querySelectorAll('button')].find(
      (button) => button.textContent === 'Select deliverable',
    )
    act(() => selectButton?.click())

    expect(mocks.navigate).toHaveBeenCalledWith('/projects/project-1/deliverables/deliverable-1')
    expect(document.querySelector('[role="dialog"]')).toBeNull()
  })
})
