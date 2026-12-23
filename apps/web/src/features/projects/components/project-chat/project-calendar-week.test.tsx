// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const api = vi.hoisted(() => ({
  get: vi.fn(() => Promise.resolve({ data: { data: [] } })),
}))

vi.mock('@/shared/lib/api', () => ({ api }))

vi.mock('@tanstack/react-query', () => ({
  useQuery: ({ queryFn }: { queryFn: () => unknown }) => {
    void queryFn()
    return { data: [meetingItem], isLoading: false }
  },
}))

vi.mock('./calendar-range-nav', () => ({
  CalendarRangeNav: ({ label }: { label: string }) => <div data-testid="range-nav">{label}</div>,
}))

vi.mock('./calendar-day-grid', () => ({
  CalendarDayGrid: ({
    columns,
    onItemClick,
  }: {
    columns: Array<{
      id: string
      label: string
      items?: (typeof meetingItem)[]
      onSlotClick?: (time: Date) => void
    }>
    onItemClick?: (item: typeof meetingItem) => void
  }) => (
    <div data-testid="day-grid" data-count={columns.length}>
      <button
        data-testid="slot-first"
        onClick={() => columns[0]?.onSlotClick?.(new Date('2026-09-03T14:00:00.000Z'))}
      />
      <button
        data-testid="item-first"
        onClick={() => {
          const item = columns.flatMap((column) => column.items ?? [])[0]
          if (item) onItemClick?.(item)
        }}
      />
    </div>
  ),
}))

vi.mock('@/features/calendar/components/calendar-create-dialog', () => ({
  CalendarCreateDialog: ({ slot }: { slot: { startTime: string; projectId?: string } }) => (
    <div
      data-testid="create-dialog"
      data-start={slot.startTime}
      data-project={slot.projectId ?? ''}
    />
  ),
}))

import { ProjectCalendarWeek } from './project-calendar-week'

const roots: Root[] = []

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-09-07T12:00:00.000Z'))
})

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
  api.get.mockClear()
  vi.useRealTimers()
})

function render(element: React.ReactElement) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  act(() => root.render(element))
  return container
}

describe('ProjectCalendarWeek', () => {
  it('requests the timeline scoped to the project', () => {
    render(<ProjectCalendarWeek projectId="project-1" />)

    const call = api.get.mock.calls.find(([url]) => url === '/calendar/timeline')
    expect(call?.[1].params.projectId).toBe('project-1')
  })

  it('renders seven day columns', () => {
    const container = render(<ProjectCalendarWeek projectId="project-1" />)

    expect(container.querySelector('[data-testid="day-grid"]')?.getAttribute('data-count')).toBe(
      '7',
    )
  })

  it('opens the create dialog scoped to the project when a slot is clicked', () => {
    const container = render(<ProjectCalendarWeek projectId="project-1" />)
    const slotButton = container.querySelector('[data-testid="slot-first"]') as HTMLButtonElement

    act(() => slotButton.click())

    const dialog = container.querySelector('[data-testid="create-dialog"]')
    expect(dialog?.getAttribute('data-project')).toBe('project-1')
    expect(dialog?.getAttribute('data-start')).toBe('2026-09-03T14:00:00.000Z')
  })

  it('reports a clicked project calendar item', () => {
    const onItemClick = vi.fn()
    const container = render(
      <ProjectCalendarWeek projectId="project-1" onItemClick={onItemClick} />,
    )

    act(() => (container.querySelector('[data-testid="item-first"]') as HTMLButtonElement).click())

    expect(onItemClick).toHaveBeenCalledWith(meetingItem)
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
