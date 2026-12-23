// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

import { CalendarDayGrid, type CalendarGridColumn } from './calendar-day-grid'

const roots: Root[] = []

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
})

function render(element: React.ReactElement) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  act(() => root.render(element))
  return container
}

const longTitleColumns: CalendarGridColumn[] = [
  { id: 'a', label: 'Sun', date: new Date('2026-08-30') },
  { id: 'b', label: 'Mon', date: new Date('2026-08-31') },
  {
    id: 'c',
    label: 'Wed',
    date: new Date('2026-09-02'),
    items: [
      {
        id: 'deadline-1',
        source: 'deliverable_internal_deadline',
        title: 'Test Deliverable 1788165209917 (internal deadline)',
        startTime: '2026-09-02T00:00:00.000Z',
        endTime: null,
        isAllDay: true,
        sourceId: 'deadline-1',
      },
    ],
  },
]

describe('CalendarDayGrid all-day row', () => {
  it('gives every all-day column min-w-0 so a long title truncates instead of stretching its column', () => {
    const container = render(<CalendarDayGrid columns={longTitleColumns} />)
    const allDayLabel = [...container.querySelectorAll('div')].find(
      (d) => d.textContent?.trim() === 'All day',
    ) as HTMLElement
    const allDayRow = allDayLabel.parentElement as HTMLElement
    const dayColumns = [...allDayRow.children].slice(1)

    expect(dayColumns).toHaveLength(3)
    for (const column of dayColumns) {
      expect(column.className).toMatch(/\bmin-w-0\b/)
      expect(column.className).toMatch(/\bflex-1\b/)
    }
  })

  it('gives every header column min-w-0 for the same reason', () => {
    const container = render(<CalendarDayGrid columns={longTitleColumns} />)
    const headerRow = container.querySelectorAll('.flex.border-b.border-border')[0] as HTMLElement
    const dayHeaderColumns = [...headerRow.children].slice(1)

    expect(dayHeaderColumns).toHaveLength(3)
    for (const column of dayHeaderColumns) {
      expect(column.className).toMatch(/\bmin-w-0\b/)
    }
  })

  it('keeps the header and all-day rows inside the scroller so the scrollbar narrows them too', () => {
    const container = render(<CalendarDayGrid columns={longTitleColumns} />)
    const scroller = container.querySelector('.overflow-y-auto') as HTMLElement
    const allDayLabel = [...container.querySelectorAll('div')].find(
      (d) => d.textContent?.trim() === 'All day',
    ) as HTMLElement
    const headerRow = container.querySelectorAll('.flex.border-b.border-border')[0] as HTMLElement

    expect(scroller.contains(headerRow)).toBe(true)
    expect(scroller.contains(allDayLabel)).toBe(true)
    expect((headerRow.parentElement as HTMLElement).className).toMatch(/\bsticky\b/)
  })

  it('truncates a long all-day title rather than leaving it unbounded', () => {
    const container = render(<CalendarDayGrid columns={longTitleColumns} />)
    const titlePill = container.querySelector(
      '[title="Test Deliverable 1788165209917 (internal deadline)"]',
    ) as HTMLElement

    expect(titlePill).not.toBeNull()
    expect(titlePill.className).toMatch(/\btruncate\b/)
  })

  it('reports a clicked timed item without treating it as an empty slot', () => {
    const onItemClick = vi.fn()
    const onSlotClick = vi.fn()
    const item = {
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
    const container = render(
      <CalendarDayGrid
        columns={[
          {
            id: 'monday',
            label: 'Mon',
            date: new Date('2026-09-07T00:00:00.000Z'),
            items: [item],
            onSlotClick,
          },
        ]}
        onItemClick={onItemClick}
      />,
    )

    const meeting = container.querySelector('[title^="Internal demo"]') as HTMLElement
    act(() => meeting.click())

    expect(onItemClick).toHaveBeenCalledWith(item)
    expect(onSlotClick).not.toHaveBeenCalled()
  })
})
