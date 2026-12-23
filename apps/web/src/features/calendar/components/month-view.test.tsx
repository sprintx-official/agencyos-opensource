// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CalendarItem } from '../types'
import { MonthView } from './month-view'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const roots: Root[] = []

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
})

describe('MonthView', () => {
  it('reports an item click without opening its day', () => {
    const onItemClick = vi.fn()
    const onDayClick = vi.fn()
    const container = render(
      <MonthView
        currentDate={new Date('2026-09-07T00:00:00.000Z')}
        items={[meetingItem]}
        onItemClick={onItemClick}
        onContextMenu={vi.fn()}
        onDayClick={onDayClick}
      />,
    )

    const itemButton = [...container.querySelectorAll('button')].find((button) =>
      button.textContent?.includes('Weekly Sales Meeting'),
    )
    act(() => itemButton?.click())

    expect(onItemClick).toHaveBeenCalledWith(meetingItem)
    expect(onDayClick).not.toHaveBeenCalled()
  })
})

function render(element: React.ReactElement) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  act(() => root.render(element))
  return container
}

const meetingItem: CalendarItem = {
  id: 'meeting-1',
  source: 'meeting',
  title: 'Weekly Sales Meeting',
  startTime: '2026-09-07T11:00:00.000Z',
  endTime: '2026-09-07T11:30:00.000Z',
  isAllDay: false,
  sourceId: 'meeting-1',
  projectName: null,
  accountName: null,
  assignedTo: null,
  isCompleted: false,
  meetingLink: null,
  description: null,
}
