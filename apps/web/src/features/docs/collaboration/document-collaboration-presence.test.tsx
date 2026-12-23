// @vitest-environment jsdom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it } from 'vitest'
import type { DocumentCollaborator } from './document-collaboration-types'
import { DocumentCollaborationPresence } from './document-collaboration-presence'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const roots: Root[] = []

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount())
  document.body.replaceChildren()
})

describe('DocumentCollaborationPresence', () => {
  it('shows remote watchers as avatars without persistent names or status text', () => {
    const container = renderPresence(collaborators.slice(0, 1))

    expect(container.textContent).not.toContain('Live')
    expect(container.textContent).not.toContain('Second User')
    expect(container.querySelector('[aria-label="Second User editing document"]')).not.toBeNull()
  })

  it('shows three avatars and opens the complete watching list from +N', () => {
    const container = renderPresence(collaborators)

    expect(container.querySelectorAll('[data-document-watcher-avatar]')).toHaveLength(3)
    expect(button(container, 'Show all 4 document watchers').textContent).toBe('+1')

    act(() => button(container, 'Show all 4 document watchers').click())

    const menu = container.querySelector('[role="dialog"][aria-label="Watching document now"]')
    expect(menu?.textContent).toContain('Second User')
    expect(menu?.textContent).toContain('Fifth User')
    expect(menu?.textContent).toContain('Editing document')
    expect(menu?.textContent).toContain('Viewing document')

    act(() =>
      button(container, 'Show all 4 document watchers').dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
      ),
    )
    expect(container.querySelector('[aria-label="Watching document now"]')).toBeNull()
  })

  it('closes the complete list after an outside click', () => {
    const container = renderPresence(collaborators)

    act(() => button(container, 'Show all 4 document watchers').click())
    act(() => document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })))

    expect(container.querySelector('[aria-label="Watching document now"]')).toBeNull()
  })

  it('renders nothing when no remote user is watching', () => {
    expect(renderPresence([]).textContent).toBe('')
  })
})

function renderPresence(watchers: DocumentCollaborator[]) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  roots.push(root)
  act(() => {
    root.render(<DocumentCollaborationPresence status="live" collaborators={watchers} />)
  })
  return container
}

function button(container: HTMLElement, label: string) {
  const match = container.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)
  if (!match) throw new Error(`Missing ${label} button`)
  return match
}

const collaborators: DocumentCollaborator[] = [
  {
    clientId: 202,
    id: 'user-2',
    name: 'Second User',
    avatarUrl: null,
    color: '#2563EB',
    activeField: 'body',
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
