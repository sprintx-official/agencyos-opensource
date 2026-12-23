// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it } from 'vitest'
import type { TaskCollaborator } from './task-collaboration-types'
import { TaskCollaborationPresence } from './task-collaboration-presence'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const roots: Root[] = []

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
})

describe('TaskCollaborationPresence', () => {
  it('shows a remote watcher as an avatar without persistent status or name text', () => {
    const container = renderPresence(collaborators.slice(0, 1))

    expect(container.textContent).not.toContain('Live')
    expect(container.textContent).not.toContain('Second User')
    expect(container.querySelector('[aria-label="Second User editing description"]')).not.toBeNull()
  })

  it('shows three avatars and opens the complete watcher list from the overflow count', () => {
    const container = renderPresence(collaborators)

    expect(container.querySelectorAll('[data-watcher-avatar]')).toHaveLength(3)
    expect(button(container, 'Show all 4 watchers').textContent).toBe('+1')

    act(() => button(container, 'Show all 4 watchers').click())

    const popover = container.querySelector('[role="dialog"][aria-label="Watching now"]')
    expect(popover?.textContent).toContain('Second User')
    expect(popover?.textContent).toContain('Third User')
    expect(popover?.textContent).toContain('Fourth User')
    expect(popover?.textContent).toContain('Fifth User')
    expect(popover?.textContent).toContain('Editing Description')

    act(() =>
      button(container, 'Show all 4 watchers').dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
      ),
    )

    expect(container.querySelector('[role="dialog"][aria-label="Watching now"]')).toBeNull()
  })

  it('closes the watcher list after an outside click', () => {
    const container = renderPresence(collaborators)

    act(() => button(container, 'Show all 4 watchers').click())
    expect(container.querySelector('[role="dialog"][aria-label="Watching now"]')).not.toBeNull()

    act(() => document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })))

    expect(container.querySelector('[role="dialog"][aria-label="Watching now"]')).toBeNull()
  })

  it('renders nothing when no other user is watching', () => {
    const container = renderPresence([], 'reconnecting')

    expect(container.textContent).toBe('')
  })
})

function renderPresence(
  watchers: TaskCollaborator[],
  status: React.ComponentProps<typeof TaskCollaborationPresence>['status'] = 'live',
) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)

  act(() => {
    root.render(<TaskCollaborationPresence status={status} collaborators={watchers} />)
  })

  return container
}

function button(container: HTMLElement, label: string) {
  const match = container.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)
  if (!match) throw new Error(`Missing ${label} button`)
  return match
}

const collaborators: TaskCollaborator[] = [
  {
    clientId: 202,
    id: 'user-2',
    name: 'Second User',
    avatarUrl: null,
    color: '#2563EB',
    activeField: 'description',
  },
  {
    clientId: 303,
    id: 'user-3',
    name: 'Third User',
    avatarUrl: null,
    color: '#DC2626',
    activeField: null,
  },
  {
    clientId: 404,
    id: 'user-4',
    name: 'Fourth User',
    avatarUrl: null,
    color: '#16A34A',
    activeField: null,
  },
  {
    clientId: 505,
    id: 'user-5',
    name: 'Fifth User',
    avatarUrl: null,
    color: '#9333EA',
    activeField: null,
  },
]
