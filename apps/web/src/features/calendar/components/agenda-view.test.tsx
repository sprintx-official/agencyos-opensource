// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CalendarItem } from '../types'
import { AgendaView } from './agenda-view'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const roots: Root[] = []

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
})

describe('AgendaView', () => {
  it('reports a clicked calendar item', () => {
    const onItemClick = vi.fn()
    const container = render(
      <AgendaView items={[taskItem]} onItemClick={onItemClick} onContextMenu={vi.fn()} />,
    )

    const itemButton = [...container.querySelectorAll('button')].find((button) =>
      button.textContent?.includes('Send proposal'),
    )
    act(() => itemButton?.click())

    expect(onItemClick).toHaveBeenCalledWith(taskItem)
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

const taskItem: CalendarItem = {
  id: 'task-1',
  source: 'task',
  title: 'Send proposal',
  startTime: '2026-09-07T00:00:00.000Z',
  endTime: null,
  isAllDay: true,
  sourceId: 'task-1',
  projectName: 'Website redesign',
  accountName: 'Acme',
  assignedTo: { id: 'user-1', firstName: 'Ayesha', lastName: 'Kerr' },
  isCompleted: false,
  meetingLink: null,
  description: null,
}
