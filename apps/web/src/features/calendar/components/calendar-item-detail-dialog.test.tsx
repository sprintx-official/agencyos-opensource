// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CalendarItem } from '../types'
import { CalendarItemDetailDialog } from './calendar-item-detail-dialog'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const roots: Root[] = []

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
})

describe('CalendarItemDetailDialog', () => {
  it('shows the selected item information', () => {
    render(<CalendarItemDetailDialog item={meetingItem} onClose={vi.fn()} />)

    expect(document.body.textContent).toContain('Weekly Sales Meeting')
    expect(document.body.textContent).toContain('Recurring meeting')
    expect(document.body.textContent).toContain('Website redesign')
    expect(document.body.textContent).toContain('Acme')
    expect(document.body.textContent).toContain('Ayesha Kerr')
    expect(document.body.textContent).toContain('Discuss pipeline')
    expect(document.body.textContent).toContain('https://meet.example.com/sales')
  })

  it('runs only the actions supplied for the item', () => {
    const onJoin = vi.fn()
    const onOpenRecord = vi.fn()
    render(
      <CalendarItemDetailDialog
        item={meetingItem}
        onClose={vi.fn()}
        onJoin={onJoin}
        onOpenRecord={onOpenRecord}
      />,
    )

    clickButton('Join Huddle')
    clickButton('Open Meeting')

    expect(onJoin).toHaveBeenCalledTimes(1)
    expect(onOpenRecord).toHaveBeenCalledTimes(1)
    expect(buttonNamed('Delete')).toBeUndefined()
    expect(buttonNamed('Edit')).toBeUndefined()
  })

  it('shows the task completion action with its current state', () => {
    const onToggleComplete = vi.fn()
    render(
      <CalendarItemDetailDialog
        item={{ ...meetingItem, source: 'task', scheduleId: null, isCompleted: true }}
        onClose={vi.fn()}
        onToggleComplete={onToggleComplete}
      />,
    )

    clickButton('Mark incomplete')
    expect(onToggleComplete).toHaveBeenCalledTimes(1)
    expect(buttonNamed('Join Huddle')).toBeUndefined()
  })
})

function render(element: React.ReactElement) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  act(() => root.render(element))
}

function buttonNamed(label: string) {
  return [...document.querySelectorAll('button')].find(
    (button) => button.textContent?.trim() === label,
  )
}

function clickButton(label: string) {
  const button = buttonNamed(label)
  expect(button).toBeTruthy()
  act(() => button?.click())
}

const meetingItem: CalendarItem = {
  id: 'meeting-1',
  source: 'meeting',
  title: 'Weekly Sales Meeting',
  startTime: '2026-09-07T11:00:00.000Z',
  endTime: '2026-09-07T11:30:00.000Z',
  isAllDay: false,
  sourceId: 'meeting-1',
  projectName: 'Website redesign',
  accountName: 'Acme',
  assignedTo: { id: 'user-1', firstName: 'Ayesha', lastName: 'Kerr' },
  isCompleted: false,
  meetingLink: 'https://meet.example.com/sales',
  scheduleId: 'schedule-1',
  description: 'Discuss pipeline',
}
