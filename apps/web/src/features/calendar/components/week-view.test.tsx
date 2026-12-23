// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CalendarItem } from '../types'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

import { WeekView } from './week-view'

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

const weekDays = [new Date('2026-08-30T00:00:00.000Z')]

describe('WeekView', () => {
  it('does not attach a click handler when onEmptySlotClick is not given', () => {
    const container = render(
      <WeekView
        weekDays={weekDays}
        items={[]}
        onItemClick={vi.fn()}
        onContextMenu={vi.fn()}
        onEmptySlotContextMenu={vi.fn()}
      />,
    )

    const dayColumn = container.querySelector('.border-l.border-border') as HTMLElement
    expect(dayColumn.className).not.toContain('cursor-pointer')
  })

  it('reports a clicked empty slot with a time on that day', () => {
    const onEmptySlotClick = vi.fn()
    const container = render(
      <WeekView
        weekDays={weekDays}
        items={[]}
        onItemClick={vi.fn()}
        onContextMenu={vi.fn()}
        onEmptySlotContextMenu={vi.fn()}
        onEmptySlotClick={onEmptySlotClick}
      />,
    )

    const slot = container.querySelector('[data-slot]') as HTMLElement
    act(() => slot.dispatchEvent(new MouseEvent('click', { bubbles: true })))

    expect(onEmptySlotClick).toHaveBeenCalledTimes(1)
    const calledWith = onEmptySlotClick.mock.calls[0][0] as Date
    expect(calledWith.toDateString()).toBe(weekDays[0].toDateString())
  })

  it('ignores clicks that land on an item rather than the empty grid', () => {
    const onEmptySlotClick = vi.fn()
    const items = [meetingItem]
    const container = render(
      <WeekView
        weekDays={weekDays}
        items={items}
        onItemClick={vi.fn()}
        onContextMenu={vi.fn()}
        onEmptySlotContextMenu={vi.fn()}
        onEmptySlotClick={onEmptySlotClick}
      />,
    )

    const itemButton = container.querySelector('button') as HTMLElement
    act(() => itemButton.dispatchEvent(new MouseEvent('click', { bubbles: true })))

    expect(onEmptySlotClick).not.toHaveBeenCalled()
  })

  it('reports a clicked calendar item without creating an empty-slot item', () => {
    const onItemClick = vi.fn()
    const onEmptySlotClick = vi.fn()
    const container = render(
      <WeekView
        weekDays={weekDays}
        items={[meetingItem]}
        onItemClick={onItemClick}
        onContextMenu={vi.fn()}
        onEmptySlotContextMenu={vi.fn()}
        onEmptySlotClick={onEmptySlotClick}
      />,
    )

    const itemButton = [...container.querySelectorAll('button')].find((button) =>
      button.textContent?.includes('Standup'),
    )
    act(() => itemButton?.click())

    expect(onItemClick).toHaveBeenCalledWith(meetingItem)
    expect(onEmptySlotClick).not.toHaveBeenCalled()
  })
})

const meetingItem: CalendarItem = {
  id: 'meeting-1',
  source: 'meeting',
  title: 'Standup',
  startTime: '2026-08-30T09:00:00.000Z',
  endTime: '2026-08-30T09:30:00.000Z',
  isAllDay: false,
  sourceId: 'meeting-1',
  projectName: null,
  accountName: null,
  assignedTo: null,
  isCompleted: false,
  meetingLink: null,
  description: null,
}
